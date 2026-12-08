import test from 'node:test';
import assert from 'node:assert/strict';
import { tools, callTool } from '../src/tools.mjs';
import { FishApi } from '../src/api.mjs';

function harness() {
  const calls = [];
  return { calls, api: { request: async (...args) => { calls.push(args); return { ok: true }; } }, preview: async id => ({ url: 'http://127.0.0.1/preview', id }) };
}
test('agent creation and draft edits use documented paths and preserve partial patches', async () => {
  const h = harness();
  const body = { name: 'Support', config: { prompt: { system_prompt: 'Help customers.' } } };
  await callTool('fish_agent_create_agent', { body }, h);
  await callTool('fish_agent_update_draft', { agent_id: 'agt_123', body: { voice: { speaking_language: 'en' } } }, h);
  assert.deepEqual(h.calls[0], ['post', '/agents', { query: undefined, body }]);
  assert.deepEqual(h.calls[1][2].body, { voice: { speaking_language: 'en' } });
});
test('invalid schemas, path traversal, extra fields and conflicting pagination fail before network', async () => {
  const h = harness();
  for (const [name, args] of [
    ['create_agent', { body: { name: '' } }],
    ['update_draft', { agent_id: 'a', body: { hallucinated_setting: true } }],
    ['get_agent', { agent_id: '../sessions' }],
    ['list_agents', { query: { cursor: 'x', page: 2 } }],
    ['get_agent', { agent_id: 'a', url: 'https://evil.test' }],
  ]) await assert.rejects(callTool('fish_agent_' + name, args, h));
  assert.equal(h.calls.length, 0);
});
test('publishing requires a reviewed hash and forwards it unchanged', async () => {
  const h = harness();
  await assert.rejects(callTool('fish_agent_publish_agent', { agent_id: 'a', body: {} }, h), /config_hash/);
  await callTool('fish_agent_publish_agent', { agent_id: 'a', body: { expected_config_hash: 'sha256:abc' } }, h);
  assert.equal(h.calls[0][2].body.expected_config_hash, 'sha256:abc');
});
test('billable test batches require one scope and explicit repeat count', async () => {
  const h = harness();
  for (const body of [{}, { all: true }, { all: true, test_ids: ['t'], repeat_count: 1 }, { test_ids: [], repeat_count: 1 }])
    await assert.rejects(callTool('fish_agent_run_tests', { agent_id: 'a', body }, h));
  await callTool('fish_agent_run_tests', { agent_id: 'a', body: { test_ids: ['t'], repeat_count: 1 } }, h);
  assert.equal(h.calls.length, 1);
});
test('draft preview returns the console without creating a session', async () => {
  const h = harness();
  const result = await callTool('fish_agent_preview', { agent_id: 'a' }, h);
  assert.equal(result.url, 'https://fish.audio/app/agents/a');
  assert.equal(h.calls.length, 0);
  assert.equal(tools.some(t => /phone|delete/.test(t.name)), false);
});
test('API sends the bearer only to Fish, serializes filters, and never retries writes', async () => {
  const seen = [];
  const api = new FishApi({ key: () => 'secret-value', fetchImpl: async (...args) => { seen.push(args); return new Response(JSON.stringify({ message: 'secret-value' }), { status: 503 }); } });
  await assert.rejects(api.request('post', '/agents', { query: { page_size: 5, search: 'a & b' }, body: { name: 'a' } }), error => /REDACTED/.test(error.message) && !error.message.includes('secret-value'));
  assert.equal(seen.length, 1);
  assert.equal(seen[0][0].origin, 'https://api.fish.audio');
  assert.equal(seen[0][0].searchParams.get('search'), 'a & b');
  assert.equal(seen[0][1].redirect, 'error');
  assert.equal(seen[0][1].headers.Authorization, 'Bearer secret-value');
});
test('missing credentials fail without network access', async () => {
  const { getApiKey } = await import('../src/api.mjs');
  assert.throws(() => getApiKey({}, '/does-not-exist/fish-test-key'), /FISH_API_KEY/);
});
