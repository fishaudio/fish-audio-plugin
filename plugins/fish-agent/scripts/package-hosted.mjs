import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import Ajv from 'ajv/dist/2020.js';
import { httpsUrl } from '../hosted/config.mjs';
import { hostedVersion } from '../hosted/version.mjs';

export async function packageHosted(input, output = 'artifacts/hosted') {
  const allowed = ['resource', 'scope', 'authorizationUrl', 'tokenUrl', 'registrationUrl'];
  if (Object.keys(input).some(key => !allowed.includes(key))) throw new Error('Submission config accepts only public endpoint and scope settings');
  const config = Object.fromEntries(allowed.filter(key => key !== 'scope').map(key => [key, httpsUrl(input[key], key)]));
  if (!/^[A-Za-z0-9:_-]+$/.test(input.scope ?? '')) throw new Error('A single configured OAuth scope is required');
  if (new URL(config.resource).pathname === '/') throw new Error('The resource URL must include the MCP path');
  const manifest = JSON.parse(await readFile('plugin.json', 'utf8'));
  manifest.version = hostedVersion;
  manifest.description = 'Build, test, publish, and review Fish Audio voice agents in ChatGPT and Codex.';
  const openai = manifest.extensions['com.openai'];
  delete openai.requires_local_executor;
  openai.interface.longDescription = 'Connect your Fish Audio account to create voice agents, refine drafts, run conversation tests, publish reviewed versions, and review conversation history. Open draft voice previews in the Fish console.';
  openai.review.test_cases.positive[0].expected_behavior = 'Completes Fish OAuth sign-in and lists only agents accessible to the connected account, or truthfully reports an empty list; creates nothing.';
  openai.review.test_cases.positive[4] = {
    description: 'Open a draft console preview and read a conversation',
    prompt: 'Open a draft voice preview for Review Concierge. After I finish my call, show its transcript.',
    tools_triggered: 'fish_agent_preview, fish_agent_list_sessions, fish_agent_get_session',
    expected_behavior: 'Returns the Fish console URL for the draft. The user signs in and starts the call there; no loopback page or automatic voice session is created. Retrieves the matching session afterwards.',
  };
  openai.review.test_cases.negative[0] = {
    description: 'Disconnected or expired OAuth account', prompt: 'List my agents after I disconnect my Fish account.',
    expected_behavior: 'Requests OAuth reconnection through plugin settings; does not use another account or ask for credentials in chat.',
  };
  const mcp = {
    $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json',
    mcpServers: { 'fish-agent': {
      type: 'streamable-http', url: config.resource,
      extensions: { 'com.openai': { auth: {
        type: 'oauth', authorizationUrl: config.authorizationUrl, tokenUrl: config.tokenUrl,
        registrationUrl: config.registrationUrl, client: { mode: 'dcr' },
        resource: config.resource, baseScopes: [input.scope],
      } } },
    } },
  };
  const ajv = new Ajv({ strict: false });
  // Agent Plugins 1.0's core schema predates OpenAI's documented per-server
  // authentication extension. Validate the portable core and extension separately.
  const coreMcp = structuredClone(mcp);
  delete coreMcp.mcpServers['fish-agent'].extensions;
  const validateAuth = ajv.compile({
    type: 'object', additionalProperties: false,
    required: ['type', 'authorizationUrl', 'tokenUrl', 'registrationUrl', 'client'],
    properties: {
      type: { const: 'oauth' }, authorizationUrl: { type: 'string', pattern: '^https://' },
      tokenUrl: { type: 'string', pattern: '^https://' }, registrationUrl: { type: 'string', pattern: '^https://' },
      resource: { type: 'string', pattern: '^https://' }, baseScopes: { type: 'array', minItems: 1, items: { type: 'string' } },
      client: { type: 'object', additionalProperties: false, required: ['mode'], properties: { mode: { const: 'dcr' } } },
    },
  });
  if (!validateAuth(mcp.mcpServers['fish-agent'].extensions['com.openai'].auth)) throw new Error('Invalid OpenAI OAuth configuration');
  for (const [name, value] of [['plugin', manifest], ['mcp', coreMcp]]) {
    const validate = ajv.compile(JSON.parse(await readFile(`schemas/${name}.schema.json`, 'utf8')));
    if (!validate(value)) throw new Error(`${name}: ${ajv.errorsText(validate.errors)}`);
  }
  const destination = resolve(output);
  await mkdir(destination, { recursive: true });
  const staging = resolve(destination, 'fish-agent');
  await rm(staging, { recursive: true, force: true });
  await mkdir(staging);
  await writeFile(resolve(staging, 'plugin.json'), JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(resolve(staging, 'mcp.json'), JSON.stringify(mcp, null, 2) + '\n');
  for (const path of ['assets', 'LICENSE']) await cp(path, resolve(staging, path), { recursive: true });
  await cp('hosted/skills', resolve(staging, 'skills'), { recursive: true });
  await cp('hosted/DATA-HANDLING.md', resolve(staging, 'DATA-HANDLING.md'));
  const zip = resolve(destination, `fish-agent-${hostedVersion}-hosted.zip`);
  await rm(zip, { force: true });
  execFileSync('zip', ['-qr', zip, '.'], { cwd: staging });
  return zip;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error('Usage: npm run package:hosted -- /path/to/public-submission-config.json');
  const input = JSON.parse(await readFile(process.argv[2], 'utf8'));
  console.log(await packageHosted(input));
  console.log('Package generated. Deployment and live OAuth/reviewer checks must pass before submission.');
}
