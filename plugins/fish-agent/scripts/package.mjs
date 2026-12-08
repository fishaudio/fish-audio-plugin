import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const manifest = JSON.parse(await readFile('plugin.json', 'utf8'));
const root = 'artifacts/marketplace';
const destination = `${root}/plugins/fish-agent`;
await rm(root, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
for (const path of ['plugin.json', 'mcp.json', 'dist', 'assets', 'skills', 'README.md', 'DATA-HANDLING.md', 'LICENSE']) await cp(path, `${destination}/${path}`, { recursive: true });
await mkdir(`${destination}/scripts`, { recursive: true });
await cp('scripts/start-mcp.sh', `${destination}/scripts/start-mcp.sh`);
await cp('scripts/install.sh', `${destination}/scripts/install.sh`);
await mkdir(`${destination}/.agents/plugins`, { recursive: true });
await writeFile(`${destination}/.agents/plugins/marketplace.json`, JSON.stringify({
  name: 'fish-agent-release', interface: { displayName: 'Fish Agent' },
  plugins: [{ name: 'fish-agent', source: { source: 'local', path: './' }, policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' }, category: 'Productivity' }],
}, null, 2) + '\n');
await mkdir(`${root}/.agents/plugins`, { recursive: true });
const marketplace = JSON.parse(await readFile('.agents/plugins/marketplace.json', 'utf8'));
marketplace.plugins[0].source.path = './plugins/fish-agent';
await writeFile(`${root}/.agents/plugins/marketplace.json`, JSON.stringify(marketplace, null, 2) + '\n');
const archive = `fish-agent-${manifest.version}.zip`;
await rm(`artifacts/${archive}`, { force: true });
execFileSync('/usr/bin/zip', ['-qr', `../../../${archive}`, '.'], { cwd: destination });
console.log(`Packaged artifacts/${archive} and ${root}. No credentials, source project data, or node_modules included.`);
