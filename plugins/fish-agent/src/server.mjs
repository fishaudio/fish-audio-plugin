import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { FishApi } from './api.mjs';
import { tools, callTool } from './tools.mjs';
import { startPreview } from './preview.mjs';
import version from './version.cjs';

async function main() {
  const api = new FishApi();
  const previews = new Map();
  const server = new Server({ name: 'fish-agent', version }, { capabilities: { tools: {} } });
  const preview = async agentId => {
    if (!previews.has(agentId)) {
      if (previews.size >= 5) { const [id, old] = previews.entries().next().value; await old.close(); previews.delete(id); }
      previews.set(agentId, await startPreview({ agentId, api }));
    }
    return { url: previews.get(agentId).url, version: 'published', instructions: 'Open this URL in a browser. A session starts only when you start a call. Keep the Codex MCP connection open while using the preview.' };
  };
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
  server.setRequestHandler(CallToolRequestSchema, async request => {
    try {
      const result = await callTool(request.params.name, request.params.arguments ?? {}, { api, preview });
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error.message }] };
    }
  });
  let closing = false;
  async function close() {
    if (closing) return;
    closing = true;
    await Promise.all([...previews.values()].map(p => p.close()));
    await server.close();
  }
  process.stdin.on('end', () => { void close(); });
  process.on('SIGTERM', () => { void close(); });
  process.on('SIGINT', () => { void close(); });
  await server.connect(new StdioServerTransport());
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
