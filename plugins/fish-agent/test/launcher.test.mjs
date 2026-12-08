import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';

test('desktop launcher discovers Node without a Homebrew or local-bin PATH', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const client = new Client({ name: 'launcher-regression', version: '1' });
  try {
    await client.connect(new StdioClientTransport({
      command: root + 'scripts/start-mcp.sh', args: [], cwd: root,
      env: { PATH: '/usr/bin:/bin', PLUGIN_ROOT: root }, stderr: 'pipe',
    }));
    assert.equal((await client.listTools()).tools.length, 22);
    const result = await client.callTool({ name: 'fish_agent_preview', arguments: { agent_id: 'launch_check' } });
    assert.equal(result.isError, undefined);
    assert.equal(JSON.parse(result.content[0].text).url, 'https://fish.audio/app/agents/launch_check');
  } finally { await client.close(); }
});
