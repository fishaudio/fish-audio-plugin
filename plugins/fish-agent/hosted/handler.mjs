import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { FishApi } from '../src/api.mjs';
import { tools, callTool } from '../src/tools.mjs';
import { hostedVersion } from './version.mjs';
import { createOAuthBroker, AuthorizationError, AuthorizationUnavailable } from './oauth.mjs';

export const MAX_BODY_BYTES = 1024 * 1024;
const json = (body, status = 200, headers = {}) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
});

export function createHostedHandler(config, { authorize = createOAuthBroker(config), createApi = key => new FishApi({ key: () => key }) } = {}) {
  const resource = new URL(config.resource);
  const metadataPath = '/.well-known/oauth-protected-resource' + resource.pathname;
  const challenge = `Bearer resource_metadata="${resource.origin}${metadataPath}", scope="${config.scope}"`;
  const authError = () => json({ error: 'unauthorized' }, 401, { 'WWW-Authenticate': challenge });
  const hostedTools = tools.map(tool => ({
    ...tool,
    ...(tool.name === 'fish_agent_preview' ? {
      description: 'Return the Fish console link to test the current draft. Requires Fish console sign-in. Does not start a call or preview the published version.',
      inputSchema: { ...tool.inputSchema, properties: { ...tool.inputSchema.properties, mode: { type: 'string', enum: ['draft'], default: 'draft' } } },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    } : {}),
    securitySchemes: [{ type: 'oauth2', scopes: [config.scope] }],
    _meta: { securitySchemes: [{ type: 'oauth2', scopes: [config.scope] }] },
  }));
  return async request => {
    const url = new URL(request.url);
    if (url.origin !== resource.origin || request.headers.has('origin') && !config.allowedOrigins.includes(request.headers.get('origin'))) {
      return json({ error: 'forbidden_origin' }, 403);
    }
    if (request.method === 'GET' && url.pathname === '/healthz') return json({ status: 'ok' });
    if (request.method === 'GET' && url.pathname === '/.well-known/openai-apps-challenge' && config.challenge) {
      return new Response(config.challenge, { headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
    }
    if (request.method === 'GET' && [metadataPath, '/.well-known/oauth-protected-resource'].includes(url.pathname)) {
      return json({ resource: config.resource, authorization_servers: [config.issuer], scopes_supported: [config.scope],
        bearer_methods_supported: ['header'], resource_name: 'Fish Agent', resource_documentation: 'https://docs.fish.audio/agents/overview' });
    }
    if (url.pathname !== resource.pathname || url.search) return json({ error: 'not_found' }, 404);
    if (!['POST', 'GET', 'DELETE'].includes(request.method)) return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST, GET, DELETE' });
    const match = /^Bearer ([A-Za-z0-9\-._~+/]+=*)$/i.exec(request.headers.get('authorization') ?? '');
    if (!match || match[1].length > 8192) return authError();
    let identity;
    try { identity = await authorize(match[1]); }
    catch (error) { return error instanceof AuthorizationError ? authError() : json({ error: 'authorization_unavailable' }, 503); }
    // Stateless transport: no resumable stream, session ID, or cross-user state.
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' });
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '')) return json({ error: 'unsupported_media_type' }, 415);
    if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) return json({ error: 'request_too_large' }, 413);
    let body;
    try {
      const reader = request.body?.getReader();
      const chunks = []; let bytes = 0;
      if (reader) while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > MAX_BODY_BYTES) { await reader.cancel(); return json({ error: 'request_too_large' }, 413); }
        chunks.push(value);
      }
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch { return json({ error: 'invalid_json' }, 400); }
    if (Array.isArray(body)) return json({ error: 'batch_not_supported' }, 400);
    const server = new Server({ name: 'fish-agent', version: hostedVersion }, { capabilities: { tools: {} } });
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: hostedTools }));
    server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
      try {
        if (params.name === 'fish_agent_preview' && params.arguments?.mode === 'published') {
          throw new Error('Hosted preview supports only the draft in the Fish console. Use mode="draft".');
        }
        // The upstream credential is minted only after arguments pass validation.
        // No process env key, local key file, or globally shared account is used.
        const api = { request: async (...args) => createApi(await identity.upstreamToken()).request(...args) };
        const result = await callTool(params.name, params.arguments ?? {}, { api });
        return { content: [{ type: 'text', text: JSON.stringify(result) }] };
      } catch (error) {
        if (error instanceof AuthorizationError) return { isError: true, content: [{ type: 'text', text: error.message }], _meta: { 'mcp/www_authenticate': [challenge] } };
        const message = error instanceof AuthorizationUnavailable ? error.message
          : /^(Invalid arguments:|Unknown tool|Unknown schema section|This operation|Read the draft|Select exactly|Use cursor|Hosted preview)/.test(error.message) ? error.message
          : 'Fish could not complete the request. Check account permissions and agent state before retrying; a write may already have taken effect.';
        return { isError: true, content: [{ type: 'text', text: message }] };
      }
    });
    try {
      await server.connect(transport);
      const response = await transport.handleRequest(request, { parsedBody: body });
      // Consume the JSON response before closing its per-request transport.
      const output = await response.text();
      const headers = new Headers(response.headers);
      headers.set('Cache-Control', 'no-store'); headers.set('X-Content-Type-Options', 'nosniff');
      return new Response(output || null, { status: response.status, headers });
    } catch { return json({ error: 'internal_error' }, 500); }
    finally { await server.close(); }
  };
}
