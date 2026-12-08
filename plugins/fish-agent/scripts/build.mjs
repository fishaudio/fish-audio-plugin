import { build } from 'esbuild';
import { readFile, readdir, writeFile } from 'node:fs/promises';
const result = await build({ entryPoints: { server: 'src/server.mjs', preview: 'src/preview-cli.mjs', 'setup-key': 'src/setup-key.mjs' }, outdir: 'dist', outExtension: { '.js': '.cjs' }, bundle: true, platform: 'node', target: 'node18', format: 'cjs', legalComments: 'linked', metafile: true });
const packages = new Set(Object.keys(result.metafile.inputs).map(path => path.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean));
const notices = [];
for (const name of [...packages].sort()) {
  const root = `node_modules/${name}`;
  const metadata = JSON.parse(await readFile(`${root}/package.json`, 'utf8'));
  const licenses = (await readdir(root)).filter(file => /^(license|licence|notice)(\.|$)/i.test(file));
  notices.push(`${name} ${metadata.version}\nLicense: ${metadata.license ?? 'See package'}\n${(await Promise.all(licenses.map(file => readFile(`${root}/${file}`, 'utf8')))).join('\n')}`);
}
await writeFile('dist/THIRD_PARTY_NOTICES.txt', notices.join('\n\n--------------------\n\n'));
console.log('Built standalone MCP server and browser preview. No runtime npm install required.');
