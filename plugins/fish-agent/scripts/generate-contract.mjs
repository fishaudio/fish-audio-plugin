import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { operations } from '../src/operations.mjs';

const input = process.argv[2];
if (!input) throw new Error('Usage: node scripts/generate-contract.mjs /path/to/fish-openapi.json');
const raw = await readFile(input, 'utf8');
const spec = JSON.parse(raw);
const contract = { source: 'https://docs.fish.audio/api-reference/openapi.json', sha256: createHash('sha256').update(raw).digest('hex'), operations: {}, components: { schemas: {} } };
function collect(value) {
  if (!value || typeof value !== 'object') return;
  if (value.$ref) {
    const name = value.$ref.split('/').at(-1);
    if (!contract.components.schemas[name]) {
      const schema = spec.components.schemas[name];
      if (!schema) throw new Error(`Unresolved schema: ${name}`);
      contract.components.schemas[name] = schema;
      collect(schema);
    }
  }
  for (const child of Object.values(value)) collect(child);
}
for (const [name, method, path] of operations) {
  const operation = spec.paths['/v1/agent' + path]?.[method];
  if (!operation) throw new Error(`Missing ${method} ${path}`);
  const body = operation.requestBody?.content?.['application/json']?.schema;
  const parameters = operation.parameters ?? [];
  contract.operations[name] = { parameters, ...(body ? { body } : {}), bodyRequired: operation.requestBody?.required ?? false };
  collect(contract.operations[name]);
}
await writeFile(new URL('../src/contract.json', import.meta.url), JSON.stringify(contract, null, 2) + '\n');
console.log(`Generated ${operations.length} operation contracts from the official OpenAPI schema.`);
