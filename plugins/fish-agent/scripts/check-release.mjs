import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const manifest = JSON.parse(await readFile('plugin.json', 'utf8'));
const archive = `artifacts/fish-agent-${manifest.version}.zip`;
const root = await mkdtemp(join(tmpdir(), 'fish-release-'));
const home = await mkdtemp(join(tmpdir(), 'fish-release-home-'));
const client = new Client({ name: 'clean-release-check', version: '1' });
try {
  execFileSync('/usr/bin/unzip', ['-q', archive, '-d', root]);
  async function inspect(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isSymbolicLink()) throw new Error('Symlink in release');
      if (/^(node_modules|\.env|api-key|\.git)$/.test(entry.name)) throw new Error('Private or development file in release');
      if (entry.isDirectory()) await inspect(path);
      else if (!entry.name.endsWith('.png')) {
        const text = await readFile(path, 'utf8');
        if (/sk-fish-[A-Za-z0-9]{16,}|\/Users\/amber\//.test(text)) throw new Error('Credential or personal absolute path in release');
      }
    }
  }
  await inspect(root);
  if (!((await stat(join(root, 'scripts/start-mcp.sh'))).mode & 0o111)) throw new Error('Launcher is not executable');
  const catalog = JSON.parse(await readFile(join(root, '.agents/plugins/marketplace.json'), 'utf8'));
  if (catalog.name !== 'fish-agent-release') throw new Error('Wrong release marketplace');
  await client.connect(new StdioClientTransport({ command: join(root, 'scripts/start-mcp.sh'), args: [], cwd: root, env: { HOME: home, USERPROFILE: home, PATH: '/usr/bin:/bin', PLUGIN_ROOT: root }, stderr: 'pipe' }));
  if (client.getServerVersion().version !== manifest.version) throw new Error('Runtime version mismatch');
  const count = (await client.listTools()).tools.length;
  if (count !== 22) throw new Error('Unexpected tool inventory');
  const auth = await client.callTool({ name: 'fish_agent_list_agents', arguments: {} });
  if (!auth.isError || !auth.content[0].text.includes('FISH_API_KEY')) throw new Error('Clean install did not report missing credentials');
  const digest = createHash('sha256').update(await readFile(archive)).digest('hex');
  await writeFile(archive + '.sha256', `${digest}  fish-agent-${manifest.version}.zip\n`);
  await writeFile('release/validation.json', JSON.stringify({ version: manifest.version, checked_at: new Date().toISOString(), platform: process.platform, node: process.version, tool_count: count, checks: ['ZIP extracted without node_modules', 'no private credential files or personal absolute paths', 'executable launcher preserved', 'MCP handshake with minimal PATH', 'runtime version matches manifest', 'all 22 tools discovered', 'missing-key onboarding under isolated HOME'], sha256: digest, live_mutations_tested: false }, null, 2) + '\n');
  console.log('Clean release passed: 22 tools, isolated credentials, minimal PATH, matching version, no personal paths or Fish keys. SHA-256 saved.');
} finally { await client.close(); await rm(root, { recursive: true, force: true }); await rm(home, { recursive: true, force: true }); }
