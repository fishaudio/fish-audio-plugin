import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { packageHosted } from '../../scripts/package-hosted.mjs';
import { hostedVersion } from '../version.mjs';

const settings = {
  resource: 'https://agent.example.test/mcp', scope: 'agents:mcp',
  authorizationUrl: 'https://fish.audio/oauth/authorize', tokenUrl: 'https://api.fish.audio/oauth/token',
  registrationUrl: 'https://api.fish.audio/oauth/register',
};
test('submission ZIP uses hosted OAuth settings and excludes local runtime and credentials', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'fish-hosted-package-'));
  try {
    const zip = await packageHosted(settings, directory);
    const files = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' });
    assert.match(files, /plugin.json/);
    assert.doesNotMatch(files, /(?:dist\/|src\/|scripts\/|node_modules|\.env|api-key)/);
    const manifest = JSON.parse(await readFile(join(directory, 'fish-agent/plugin.json'), 'utf8'));
    assert.equal(manifest.version, hostedVersion);
    assert.equal(manifest.extensions['com.openai'].requires_local_executor, undefined);
    const mcp = JSON.parse(await readFile(join(directory, 'fish-agent/mcp.json'), 'utf8'));
    const server = mcp.mcpServers['fish-agent'];
    assert.equal(server.type, 'streamable-http');
    assert.equal(server.url, settings.resource);
    assert.equal(server.extensions['com.openai'].auth.client.mode, 'dcr');
    assert.equal(server.command, undefined);
    assert.equal(server.headers, undefined);
    await assert.rejects(() => packageHosted({ ...settings, clientSecret: 'never-package-me' }, directory), /public endpoint/);
    await assert.rejects(() => packageHosted({ ...settings, resource: 'http://agent.test/mcp' }, directory), /HTTPS/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
