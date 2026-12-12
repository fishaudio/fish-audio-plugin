import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

test('HTTP entrypoint serves discovery, requires OAuth, and enforces the public host', async () => {
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const child = spawn(process.execPath, ['hosted/main.mjs'], { env: {
    PATH: process.env.PATH, PORT: String(port),
    FISH_AGENT_RESOURCE_URL: 'https://agents.example.test/mcp',
    FISH_OAUTH_ISSUER: 'https://auth.example.test', FISH_AGENT_OAUTH_SCOPE: 'agents:mcp',
    FISH_OAUTH_INTROSPECTION_URL: 'https://auth.example.test/introspect',
    FISH_OAUTH_EXCHANGE_URL: 'https://auth.example.test/token',
    FISH_AGENT_UPSTREAM_RESOURCE: 'https://api.fish.audio/v1/agent',
    FISH_AGENT_OAUTH_CLIENT_ID: 'test-client', FISH_AGENT_OAUTH_CLIENT_SECRET: 'test-secret',
  }, stdio: ['ignore', 'pipe', 'pipe'] });
  let logs = '';
  child.stdout.on('data', data => { logs += data; });
  child.stderr.on('data', data => { logs += data; });
  const exited = once(child, 'exit');
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Hosted server startup timed out: ${logs}`)), 10000);
      child.stdout.once('data', () => { clearTimeout(timer); resolve(); });
      child.once('exit', code => { clearTimeout(timer); reject(new Error(`Hosted server exited: ${code}`)); });
    });
    const send = (path, host = 'agents.example.test') => new Promise((resolve, reject) => {
      request({ host: '127.0.0.1', port, path, headers: { Host: host } }, response => {
        let body = '';
        response.on('data', part => { body += part; });
        response.on('end', () => resolve({ status: response.statusCode, body, headers: response.headers }));
      }).on('error', reject).end();
    });
    assert.equal((await send('/healthz')).status, 200);
    const metadata = await send('/.well-known/oauth-protected-resource/mcp');
    assert.equal(JSON.parse(metadata.body).resource, 'https://agents.example.test/mcp');
    assert.equal((await send('/mcp')).status, 401);
    assert.equal((await send('/healthz', 'evil.test')).status, 403);
    assert.equal((await send('/unknown')).status, 404);
    assert.doesNotMatch(logs, /test-secret/);
  } finally { child.kill('SIGTERM'); await exited; }
});
