import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'node:http';
import { startPreview } from '../src/preview.mjs';

test('preview is idle on load; cross-origin requests cannot mint sessions', async () => {
  const calls = [];
  const preview = await startPreview({ agentId: 'agt_test', api: { request: async (...args) => { calls.push(args); return { token: 'short-lived', session_id: 's1' }; } } });
  try {
    const page = await (await fetch(preview.url)).text();
    assert.match(page, /Published version preview/);
    assert.match(page, /agent-widget-embed@1\.2\.0/);
    assert.equal(calls.length, 0);
    const url = new URL(preview.url);
    const headers = { Origin: url.origin, 'X-Preview-Token': url.pathname.slice(1) };
    const forbidden = await fetch(preview.url + '/session', { method: 'POST', headers: { ...headers, Origin: 'https://evil.test' } });
    assert.equal(forbidden.status, 403);
    assert.equal(calls.length, 0);
    const response = await fetch(preview.url + '/session', { method: 'POST', headers });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { token: 'short-lived', session_id: 's1' });
    assert.deepEqual(calls, [['post', '/sessions', { body: { agent_id: 'agt_test' } }]]);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    // Modern fetch rewrites Host; use HTTP directly to send the hostile header.
    const wrongHostStatus = await new Promise((resolve, reject) => {
      get(preview.url, { headers: { Host: 'evil.test' } }, response => {
        response.resume();
        resolve(response.statusCode);
      }).on('error', reject);
    });
    assert.equal(wrongHostStatus, 403);
  } finally { await preview.close(); }
});
