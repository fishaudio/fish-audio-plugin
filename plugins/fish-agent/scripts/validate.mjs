import { readFile, access } from 'node:fs/promises';
import Ajv from 'ajv/dist/2020.js';
const ajv = new Ajv({ strict: false });
for (const name of ['plugin', 'mcp']) {
  const schema = JSON.parse(await readFile(`schemas/${name}.schema.json`, 'utf8'));
  const value = JSON.parse(await readFile(`${name}.json`, 'utf8'));
  const validate = ajv.compile(schema);
  if (!validate(value)) throw new Error(`${name}: ${ajv.errorsText(validate.errors)}`);
}
for (const path of ['assets/icon.png', 'dist/server.cjs', 'dist/preview.cjs', 'dist/setup-key.cjs', 'skills/manage-agents/SKILL.md']) await access(path);
const skill = await readFile('skills/manage-agents/SKILL.md', 'utf8');
if (!/^---\nname: manage-agents\ndescription: .+\n---\n/.test(skill) || skill.includes('[TODO')) throw new Error('Invalid or unfinished skill frontmatter');
console.log('Manifest and MCP schemas valid; runtime files and skill present.');
