import { emitKeypressEvents } from 'node:readline';
import { mkdir, writeFile, chmod, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { FishApi, defaultKeyPath } from './api.mjs';

async function main() {
  if (!process.stdin.isTTY) throw new Error('Run this command in an interactive terminal. Do not put the key in a command argument or chat.');
  console.log('Create or copy a key at https://fish.audio/app/agents/api-keys?new=1');
  process.stdout.write('Fish API key (hidden; Enter to save, Ctrl+C to cancel): ');
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  const key = await new Promise(resolve => {
    let value = '';
    function finish(result) {
      process.stdin.off('keypress', onKey);
      process.stdin.setRawMode(false); process.stdin.pause();
      process.stdout.write('\n'); resolve(result);
    }
    function onKey(str, key = {}) {
      if (key.ctrl && key.name === 'c') return finish(null);
      if (key.name === 'return' || key.name === 'enter') return finish(value.trim());
      if (key.name === 'backspace') value = value.slice(0, -1);
      else if (str && !key.ctrl && !key.meta) value += str.replace(/[\x00-\x1f\x7f]/g, '');
    }
    process.stdin.on('keypress', onKey);
  });
  if (!key) { console.log('Cancelled; no credential was changed.'); return; }
  await new FishApi({ key: () => key }).request('get', '/agents', { query: { page_size: 1 } });
  await mkdir(dirname(defaultKeyPath), { recursive: true, mode: 0o700 });
  const temporary = defaultKeyPath + '.' + process.pid + '.tmp';
  await writeFile(temporary, key + '\n', { mode: 0o600, flag: 'wx' });
  await chmod(temporary, 0o600);
  await rename(temporary, defaultKeyPath);
  console.log(`Authentication passed. Saved the key privately to ${defaultKeyPath}. The plugin reads it on the next API request.`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
