import { createServer } from 'node:http';
import { loadConfig } from './config.mjs';
import { createHostedHandler, MAX_BODY_BYTES } from './handler.mjs';

const config = loadConfig();
const handle = createHostedHandler(config);
const canonical = new URL(config.resource);
const server = createServer({ requestTimeout: 20000, headersTimeout: 10000, maxHeaderSize: 16384 }, async (req, res) => {
  try {
    // Configure the TLS proxy to preserve Host. Do not trust forwarded headers.
    if (req.headers.host !== canonical.host || !req.url?.startsWith('/') || req.url.startsWith('//')) {
      res.writeHead(403); res.end(); return;
    }
    const parts = []; let size = 0;
    for await (const part of req) {
      size += part.length;
      if (size > MAX_BODY_BYTES) { res.writeHead(413, { Connection: 'close' }); res.end(); return; }
      parts.push(part);
    }
    const request = new Request(canonical.origin + req.url, {
      method: req.method, headers: req.headers,
      ...(['GET', 'HEAD'].includes(req.method) ? {} : { body: Buffer.concat(parts) }),
    });
    const response = await handle(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch { if (!res.headersSent) res.writeHead(500); res.end(); }
});
server.listen(config.port, '0.0.0.0', () => console.log('Fish Agent hosted MCP listening'));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => {
  server.close(() => process.exit(0));
  setTimeout(() => { server.closeAllConnections(); process.exit(1); }, 10000).unref();
});
