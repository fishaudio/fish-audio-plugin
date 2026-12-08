import Ajv from 'ajv';
import contract from './contract.cjs';
import { operations } from './operations.mjs';

const ajv = new Ajv({ strict: false, validateFormats: false, allErrors: true });
const object = properties => ({ type: 'object', properties, additionalProperties: false });
const id = { type: 'string', minLength: 1, maxLength: 200, pattern: '^[A-Za-z0-9_-]+$' };
const definitions = new Map();
const validators = new Map();

export function bodySchema(name) {
  const body = contract.operations[name]?.body;
  if (!body) throw new Error('This operation has no JSON body schema.');
  const schemas = {};
  function visit(value) {
    if (!value || typeof value !== 'object') return;
    if (value.$ref) {
      const key = value.$ref.split('/').at(-1);
      if (!schemas[key]) { schemas[key] = contract.components.schemas[key]; visit(schemas[key]); }
    }
    for (const child of Object.values(value)) visit(child);
  }
  visit(body);
  return { ...body, components: { schemas } };
}

for (const [name, method, path, description] of operations) {
  const c = contract.operations[name];
  const properties = {}; const required = []; const queryProperties = {};
  for (const parameter of c.parameters) {
    if (parameter.in === 'path') {
      properties[parameter.name] = parameter.schema.type === 'integer' ? parameter.schema : id;
      required.push(parameter.name);
    } else if (parameter.in === 'query') queryProperties[parameter.name] = { ...parameter.schema, description: parameter.description };
  }
  if (Object.keys(queryProperties).length) properties.query = object(queryProperties);
  if (c.body) {
    properties.body = { type: 'object', description: `JSON request body. Use fish_agent_schema(operation="${name}") for exact fields.`, additionalProperties: true };
    validators.set(name, ajv.compile(bodySchema(name)));
    if (c.bodyRequired || name === 'publish_agent' || name === 'run_tests') required.push('body');
  }
  const inputSchema = { ...object(properties), required };
  const tool = { name: `fish_agent_${name}`, description, inputSchema, annotations: { readOnlyHint: method === 'get', destructiveHint: method !== 'get' && !['create_agent', 'create_test'].includes(name), idempotentHint: method === 'get', openWorldHint: true } };
  definitions.set(tool.name, { name, method, path, tool, validate: ajv.compile(inputSchema) });
}

export const tools = [
  { name: 'fish_agent_schema', description: 'Read the exact Fish API JSON body schema before creating or editing an agent or test. Optional section returns one configuration section.', inputSchema: { ...object({ operation: { enum: [...validators.keys()], type: 'string' }, section: { type: 'string', description: 'For example prompt or voice for update_draft.' } }), required: ['operation'] }, annotations: { readOnlyHint: true, openWorldHint: false } },
  ...[...definitions.values()].map(d => d.tool),
  { name: 'fish_agent_preview', description: 'Return the console link for a draft voice preview, or start a local browser preview of a published agent. Opening the local page creates no session; the user starts the call. Calls use Fish API credit.', inputSchema: { ...object({ agent_id: id, mode: { enum: ['draft', 'published'], type: 'string', default: 'draft' } }), required: ['agent_id'] }, annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true } },
];
const specialValidators = new Map(tools.filter(t => !definitions.has(t.name)).map(t => [t.name, ajv.compile(t.inputSchema)]));
function validate(check, args) {
  if (!check(args)) throw new Error(`Invalid arguments: ${ajv.errorsText(check.errors, { separator: '; ' })}`);
}

export async function callTool(toolName, args, { api, preview }) {
  if (specialValidators.has(toolName)) validate(specialValidators.get(toolName), args);
  if (toolName === 'fish_agent_schema') {
    const schema = bodySchema(args.operation);
    if (!args.section) return schema;
    const root = schema.$ref ? contract.components.schemas[schema.$ref.split('/').at(-1)] : schema;
    if (!root.properties?.[args.section]) throw new Error('Unknown schema section');
    return { ...root.properties[args.section], components: schema.components };
  }
  if (toolName === 'fish_agent_preview') {
    if (args.mode !== 'published') return { url: `https://fish.audio/app/agents/${args.agent_id}`, instructions: 'Open the console and click Test call to talk to the current draft.' };
    return preview(args.agent_id);
  }
  const definition = definitions.get(toolName);
  if (!definition) throw new Error('Unknown tool');
  validate(definition.validate, args);
  if (args.body !== undefined) validate(validators.get(definition.name), args.body);
  if (args.query?.cursor != null && args.query?.page != null) throw new Error('Use cursor or page, not both.');
  if (definition.name === 'publish_agent' && !args.body.expected_config_hash) throw new Error('Read the draft and pass its config_hash as body.expected_config_hash before publishing.');
  if (definition.name === 'run_tests') {
    const scopes = ['all', 'test_ids', 'folder_id'].filter(k => args.body[k] !== undefined);
    if (scopes.length !== 1 || !args.body.repeat_count) throw new Error('Select exactly one of all, test_ids, folder_id and set repeat_count explicitly.');
  }
  const path = definition.path.replace(/\{([^}]+)\}/g, (_, name) => encodeURIComponent(args[name]));
  return api.request(definition.method, path, { query: args.query, body: args.body });
}
