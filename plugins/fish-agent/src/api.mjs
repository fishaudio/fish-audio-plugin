import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const defaultKeyPath = join(homedir(), '.config', 'fish-agent', 'api-key');
export function getApiKey(env = process.env, fallbackPath = defaultKeyPath) {
  const file = env.FISH_API_KEY_FILE || (existsSync(fallbackPath) ? fallbackPath : undefined);
  const key = env.FISH_API_KEY || (file ? readFileSync(file, 'utf8').trim() : '');
  if (!key) throw new Error('Set FISH_API_KEY or FISH_API_KEY_FILE in the MCP server environment. Get a key at https://fish.audio/app/agents/api-keys?new=1. Never paste keys into chat.');
  return key;
}

export class FishApi {
  constructor({ key = getApiKey, fetchImpl = fetch, timeoutMs = 30000 } = {}) {
    this.key = key; this.fetch = fetchImpl; this.timeoutMs = timeoutMs;
  }
  async request(method, path, { query = {}, body } = {}) {
    if (!path.startsWith('/') || path.includes('..') || path.includes('?') || path.includes('#')) throw new Error('Invalid API path');
    const key = this.key();
    const url = new URL('https://api.fish.audio/v1/agent' + path);
    for (const [name, value] of Object.entries(query)) if (value !== null && value !== undefined) url.searchParams.set(name, String(value));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetch(url, {
        method: method.toUpperCase(), redirect: 'error', signal: controller.signal,
        headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const raw = await response.text();
      let result;
      try { result = raw ? JSON.parse(raw) : {}; } catch { throw new Error(`Fish returned non-JSON (HTTP ${response.status}).`); }
      if (!response.ok) {
        const detail = JSON.stringify(result).split(key).join('[REDACTED]').slice(0, 2000);
        throw new Error(`Fish API HTTP ${response.status}: ${detail}${method !== 'get' && response.status >= 500 ? ' Outcome may be unknown; inspect state before retrying.' : ''}`);
      }
      return result;
    } catch (error) {
      if (controller.signal.aborted) throw new Error(`Fish request timed out.${method !== 'get' ? ' Outcome may be unknown; inspect state before retrying.' : ''}`);
      throw new Error(String(error.message).split(key).join('[REDACTED]'));
    } finally { clearTimeout(timer); }
  }
}
