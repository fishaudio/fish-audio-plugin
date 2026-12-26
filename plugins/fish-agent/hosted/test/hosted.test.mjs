import test from 'node:test';
import assert from 'node:assert/strict';
import { createHostedHandler, MAX_BODY_BYTES } from '../handler.mjs';
import { createOAuthBroker, AuthorizationError, AuthorizationUnavailable } from '../oauth.mjs';
import { loadConfig } from '../config.mjs';

const config = {
  resource: 'https://agents.example.test/mcp', issuer: 'https://auth.example.test', scope: 'agents:mcp',
  introspectionUrl: 'https://auth.example.test/introspect', exchangeUrl: 'https://auth.example.test/token',
  upstreamResource: 'https://api.fish.audio/v1/agent', clientId: 'agent-service', clientSecret: 'test-secret',
  allowedOrigins: ['https://agents.example.test'], challenge: 'test-domain-challenge',
};
const claims = () => ({ active: true, iss: config.issuer, aud: config.resource, sub: 'account-a', client_id: 'chatgpt', scope: config.scope, exp: Date.now() / 1000 + 60 });
const request = (body, token = 'user-a', extra = {}) => new Request(config.resource, {
  method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...extra },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...body }),
});

test('hosted discovery and authentication fail closed without leaking auth details', async () => {
  const handle = createHostedHandler(config, { authorize: async () => { throw new AuthorizationError(); } });
  const metadata = await (await handle(new Request('https://agents.example.test/.well-known/oauth-protected-resource/mcp'))).json();
  assert.equal(metadata.resource, config.resource);
  assert.deepEqual(metadata.authorization_servers, [config.issuer]);
  const missing = await handle(new Request(config.resource, { method: 'POST' }));
  assert.equal(missing.status, 401);
  assert.match(missing.headers.get('www-authenticate'), /oauth-protected-resource\/mcp/);
  assert.equal((await handle(request({ method: 'tools/list' }))).status, 401);
  assert.equal((await handle(request({ method: 'tools/list' }, 'user-a', { Origin: 'https://evil.test' }))).status, 403);
  assert.equal((await handle(new Request('https://evil.test/mcp'))).status, 403);
  assert.equal(await (await handle(new Request('https://agents.example.test/.well-known/openai-apps-challenge'))).text(), config.challenge);
  const unavailable = createHostedHandler(config, { authorize: async () => { throw new Error('private credential'); } });
  const failure = await unavailable(request({ method: 'tools/list' }));
  assert.equal(failure.status, 503);
  assert.doesNotMatch(await failure.text(), /private credential/);
});

test('hosted MCP initializes, lists OAuth tools, and isolates simultaneous users', async () => {
  const calls = []; const exchanged = [];
  const handle = createHostedHandler(config, {
    authorize: async token => ({ subject: token, upstreamToken: async () => { exchanged.push(token); return `delegated-${token}`; } }),
    createApi: key => ({ request: async (...args) => { await new Promise(resolve => setTimeout(resolve, key.endsWith('a') ? 15 : 1)); calls.push([key, ...args]); return { account: key }; } }),
  });
  const initialized = await (await handle(request({ method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1' } } }))).json();
  assert.equal(initialized.result.serverInfo.name, 'fish-agent');
  const listed = await handle(request({ method: 'tools/list' }));
  assert.equal(listed.headers.get('mcp-session-id'), null);
  const catalog = (await listed.json()).result.tools;
  assert.equal(catalog.length, 22);
  assert.ok(catalog.every(tool => tool.securitySchemes[0].scopes.includes(config.scope)));
  assert.deepEqual(catalog.find(t => t.name === 'fish_agent_preview').inputSchema.properties.mode.enum, ['draft']);
  assert.equal(exchanged.length, 0);
  const results = await Promise.all(['user-a', 'user-b'].map(async token => {
    const result = await (await handle(request({ method: 'tools/call', params: { name: 'fish_agent_list_agents', arguments: {} } }, token))).json();
    return JSON.parse(result.result.content[0].text).account;
  }));
  assert.deepEqual(results, ['delegated-user-a', 'delegated-user-b']);
  assert.equal(calls.length, 2);
  for (const params of [
    { name: 'fish_agent_list_agents', arguments: { unexpected: true } },
    { name: 'fish_agent_preview', arguments: { agent_id: 'agt_1', mode: 'published' } },
  ]) assert.equal((await (await handle(request({ method: 'tools/call', params }))).json()).result.isError, true);
  assert.equal(exchanged.length, 2, 'invalid calls must not exchange credentials or reach Fish');
  const preview = await (await handle(request({ method: 'tools/call', params: { name: 'fish_agent_preview', arguments: { agent_id: 'agt_1' } } }))).json();
  assert.equal(JSON.parse(preview.result.content[0].text).url, 'https://fish.audio/app/agents/agt_1');
  assert.equal(exchanged.length, 2, 'preview must not mint voice sessions');
});

test('hosted requests bound input sizes, reject batches, and redact provider failures', async () => {
  const handle = createHostedHandler(config, {
    authorize: async () => ({ upstreamToken: async () => 'delegated-secret' }),
    createApi: () => ({ request: async () => { throw new Error('provider response with delegated-secret'); } }),
  });
  const failed = await (await handle(request({ method: 'tools/call', params: { name: 'fish_agent_list_agents', arguments: {} } }))).json();
  assert.equal(failed.result.isError, true);
  assert.doesNotMatch(JSON.stringify(failed), /delegated-secret/);
  assert.equal((await handle(request({ huge: 'x'.repeat(MAX_BODY_BYTES) }))).status, 413);
  const batch = new Request(config.resource, { method: 'POST', headers: { Authorization: 'Bearer test', 'Content-Type': 'application/json' }, body: '[]' });
  assert.equal((await handle(batch)).status, 400);
  assert.equal((await handle(new Request(config.resource, { headers: { Authorization: 'Bearer test' } }))).status, 405);
});

test('OAuth verifies audience, issuer, expiry, scope, subject and active status', async () => {
  for (const patch of [{ active: false }, { iss: 'wrong' }, { aud: 'https://api.fish.audio/mcp' }, { exp: 1 }, { exp: undefined }, { scope: 'mcp' }, { sub: '' }, { client_id: '' }, { nbf: Date.now() / 1000 + 60 }]) {
    const authorize = createOAuthBroker(config, { fetchImpl: async () => Response.json({ ...claims(), ...patch }) });
    await assert.rejects(() => authorize('oauth-user-token'), AuthorizationError);
  }
});

test('OAuth exchanges per-user tokens without passthrough, redirects, or retries', async () => {
  const requests = [];
  const authorize = createOAuthBroker(config, { fetchImpl: async (url, options) => {
    requests.push([url, options]);
    return Response.json(url === config.introspectionUrl ? claims() : {
      access_token: 'delegated-token', token_type: 'Bearer', expires_in: 60,
      issued_token_type: 'urn:ietf:params:oauth:token-type:access_token',
    });
  } });
  const identity = await authorize('oauth-user-token');
  assert.equal(identity.subject, 'account-a');
  assert.equal(await identity.upstreamToken(), 'delegated-token');
  assert.equal(requests.length, 2);
  assert.ok(requests.every(([, options]) => options.redirect === 'error'));
  const exchange = new URLSearchParams(requests[1][1].body);
  assert.equal(exchange.get('subject_token'), 'oauth-user-token');
  assert.equal(exchange.get('resource'), config.upstreamResource);
  const passThrough = createOAuthBroker(config, { fetchImpl: async url => Response.json(url === config.introspectionUrl ? claims() : {
    access_token: 'same-token', token_type: 'Bearer', expires_in: 60, issued_token_type: 'urn:ietf:params:oauth:token-type:access_token',
  }) });
  await assert.rejects(() => passThrough('same-token').then(user => user.upstreamToken()), AuthorizationUnavailable);
  let attempts = 0;
  const down = createOAuthBroker(config, { fetchImpl: async () => { attempts++; throw new Error('secret'); } });
  await assert.rejects(() => down('user-token'), AuthorizationUnavailable);
  assert.equal(attempts, 1);
});

test('hosted configuration requires explicit OAuth integration and HTTPS', () => {
  assert.throws(() => loadConfig({ FISH_API_KEY: 'never-use-an-operator-key' }), /Missing FISH_AGENT_RESOURCE_URL/);
  assert.throws(() => loadConfig({ FISH_AGENT_RESOURCE_URL: 'http://example.test/mcp' }), /HTTPS/);
});
