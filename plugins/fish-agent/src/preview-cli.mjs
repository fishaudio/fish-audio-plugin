import { FishApi } from './api.mjs';
import { startPreview } from './preview.mjs';

startPreview({ agentId: process.env.AGENT_ID, api: new FishApi(), port: Number(process.env.PORT || 3000) }).then(preview => {
  console.log(`Open ${preview.url}`);
  const stop = () => { void preview.close(); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}).catch(error => { console.error(error.message); process.exitCode = 1; });
