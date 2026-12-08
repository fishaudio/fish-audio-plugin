import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('built plugin completes an MCP handshake, lists tools, validates calls, and returns schemas', async () => {
  const home = await mkdtemp(join(tmpdir(), 'fish-agent-test-'));
  const transport = new StdioClientTransport({ command: process.execPath, args: ['dist/server.cjs'], env: { HOME: home, USERPROFILE: home }, stderr: 'pipe' });
  const client = new Client({ name: 'fish-agent-test', version: '1.0.0' });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.equal(tools.length, 22);
    const schema = await client.callTool({ name: 'fish_agent_schema', arguments: { operation: 'update_draft', section: 'voice' } });
    assert.equal(schema.isError, undefined);
    assert.ok(JSON.parse(schema.content[0].text).components.schemas.PublicAgentVoicePatch);
    const invalid = await client.callTool({ name: 'fish_agent_create_agent', arguments: { body: { name: '' } } });
    assert.equal(invalid.isError, true);
    const auth = await client.callTool({ name: 'fish_agent_list_agents', arguments: {} });
    assert.equal(auth.isError, true);
    assert.match(auth.content[0].text, /FISH_API_KEY/);
  } finally { await client.close(); await rm(home, { recursive: true, force: true }); }
});
