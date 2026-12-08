// src/api.mjs
var import_node_fs = require("node:fs");
var import_node_os = require("node:os");
var import_node_path = require("node:path");
var defaultKeyPath = (0, import_node_path.join)((0, import_node_os.homedir)(), ".config", "fish-agent", "api-key");
function getApiKey(env = process.env, fallbackPath = defaultKeyPath) {
  const file = env.FISH_API_KEY_FILE || ((0, import_node_fs.existsSync)(fallbackPath) ? fallbackPath : void 0);
  const key = env.FISH_API_KEY || (file ? (0, import_node_fs.readFileSync)(file, "utf8").trim() : "");
  if (!key) throw new Error("Set FISH_API_KEY or FISH_API_KEY_FILE in the MCP server environment. Get a key at https://fish.audio/app/agents/api-keys?new=1. Never paste keys into chat.");
  return key;
}
var FishApi = class {
  constructor({ key = getApiKey, fetchImpl = fetch, timeoutMs = 3e4 } = {}) {
    this.key = key;
    this.fetch = fetchImpl;
    this.timeoutMs = timeoutMs;
  }
  async request(method, path, { query = {}, body } = {}) {
    if (!path.startsWith("/") || path.includes("..") || path.includes("?") || path.includes("#")) throw new Error("Invalid API path");
    const key = this.key();
    const url = new URL("https://api.fish.audio/v1/agent" + path);
    for (const [name, value] of Object.entries(query)) if (value !== null && value !== void 0) url.searchParams.set(name, String(value));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetch(url, {
        method: method.toUpperCase(),
        redirect: "error",
        signal: controller.signal,
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json", ...body !== void 0 ? { "Content-Type": "application/json" } : {} },
        ...body !== void 0 ? { body: JSON.stringify(body) } : {}
      });
      const raw = await response.text();
      let result;
      try {
        result = raw ? JSON.parse(raw) : {};
      } catch {
        throw new Error(`Fish returned non-JSON (HTTP ${response.status}).`);
      }
      if (!response.ok) {
        const detail = JSON.stringify(result).split(key).join("[REDACTED]").slice(0, 2e3);
        throw new Error(`Fish API HTTP ${response.status}: ${detail}${method !== "get" && response.status >= 500 ? " Outcome may be unknown; inspect state before retrying." : ""}`);
      }
      return result;
    } catch (error) {
      if (controller.signal.aborted) throw new Error(`Fish request timed out.${method !== "get" ? " Outcome may be unknown; inspect state before retrying." : ""}`);
      throw new Error(String(error.message).split(key).join("[REDACTED]"));
    } finally {
      clearTimeout(timer);
    }
  }
};

// src/preview.mjs
var import_node_http = require("node:http");
var import_node_crypto = require("node:crypto");
async function startPreview({ agentId, api, port = 0 }) {
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(agentId)) throw new Error("Invalid agent ID");
  const token = (0, import_node_crypto.randomBytes)(24).toString("hex");
  const route = "/" + token;
  let origin;
  let pending = false;
  let starts = [];
  const server = (0, import_node_http.createServer)(async (req, res) => {
    const reply = (status, body, type = "application/json") => {
      res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY" });
      res.end(type === "application/json" ? JSON.stringify(body) : body);
    };
    if (req.headers.host !== new URL(origin).host) return reply(403, { error: "Invalid host" });
    if (req.method === "GET" && req.url === route) return reply(200, page(agentId, route, token), "text/html; charset=utf-8");
    if (req.method !== "POST" || req.url !== route + "/session") return reply(404, { error: "Not found" });
    if (req.headers.origin !== origin || req.headers["x-preview-token"] !== token) return reply(403, { error: "Open the preview page to start a call." });
    starts = starts.filter((t) => Date.now() - t < 6e4);
    if (pending || starts.length >= 5) return reply(429, { error: "Please wait before starting another call." });
    pending = true;
    starts.push(Date.now());
    try {
      const session = await api.request("post", "/sessions", { body: { agent_id: agentId } });
      reply(200, session);
    } catch (error) {
      reply(502, { error: error.message });
    } finally {
      pending = false;
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  origin = `http://127.0.0.1:${server.address().port}`;
  return { url: origin + route, close: () => new Promise((resolve) => {
    server.close(resolve);
    server.closeIdleConnections?.();
  }) };
}
function page(agentId, route, token) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fish Agent \xB7 Voice preview</title>
<style>
:root{color-scheme:dark;font-family:Inter,ui-sans-serif,system-ui,sans-serif;background:#091716;color:#edf8f4}*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 80% 0%,#164b42 0%,transparent 60%)}main{max-width:980px;margin:auto;padding:48px 28px}header{display:flex;justify-content:space-between;align-items:center;font-weight:650}.badge{border:1px solid #3a5e53;border-radius:99px;padding:8px 14px;color:#b7d6c9;font-size:12px}.eyebrow{color:#9bceb9;letter-spacing:.15em;font-size:12px;text-transform:uppercase;margin-top:90px}h1{font-size:clamp(42px,7vw,72px);line-height:1.05;letter-spacing:-.055em;margin:18px 0 24px;max-width:720px}p{color:#b4c8c1;line-height:1.7;max-width:590px;font-size:17px}.panel{margin-top:46px;padding:26px;border:1px solid #31564b;border-radius:20px;background:#132b25;display:grid;grid-template-columns:1fr 1fr;gap:28px}h2{font-size:15px;margin:0 0 12px}.panel p{font-size:14px;margin:0}a{color:#a4f5ce;text-underline-offset:4px}code{display:block;font-size:12px;overflow-wrap:anywhere;color:#a5bdb3;margin-top:10px}#status{font-size:13px;margin-top:24px}footer{margin-top:50px;color:#7f9f92;font-size:12px}@media(max-width:600px){.panel{grid-template-columns:1fr}.eyebrow{margin-top:60px}}
</style></head><body><main><header><span>\u25C9 Fish Agent</span><span class="badge">Published version preview</span></header>
<div class="eyebrow">Hear your agent in action</div><h1>A real conversation.<br>Your agent\u2019s voice.</h1><p>Open the call button in the corner to start. Allow microphone access, try your scenarios, and end the call when you\u2019re done.</p>
<div class="panel"><section><h2>What you\u2019re testing</h2><p>This page connects to the currently published version. For unpublished changes, use <a href="https://fish.audio/app/agents/${agentId}" target="_blank" rel="noopener noreferrer">Test call in the Fish console</a>.</p></section><section><h2>You control when it starts</h2><p>Opening this page does not start a session. Calls use your Fish API credit at the current <a href="https://docs.fish.audio/agents/pricing" target="_blank" rel="noopener noreferrer">usage rates</a>.</p></section></div>
<p id="status" role="status">Loading voice controls\u2026</p><footer>Agent<code>${agentId}</code></footer></main>
<fish-agent agent-name="Fish Agent preview"></fish-agent>
<script>
const status = document.getElementById('status');
customElements.whenDefined('fish-agent').then(() => {
  document.querySelector('fish-agent').sessionTokenProvider = async () => {
    status.textContent = 'Connecting\u2026';
    try {
      const response = await fetch(${JSON.stringify(route + "/session")}, {method:'POST',headers:{'X-Preview-Token':${JSON.stringify(token)}}});
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Could not start the call.');
      status.textContent = 'Session ready. Use the call controls to hang up.';
      return body;
    } catch(error) { status.textContent = error.message; throw error; }
  };
  status.textContent = 'Ready. Open the call button to begin.';
});
</script>
<script src="https://unpkg.com/@fishaudio/agent-widget-embed@1.2.0" async onerror="document.getElementById('status').textContent='Voice controls could not load. Check your connection and refresh.'"></script>
</body></html>`;
}

// src/preview-cli.mjs
startPreview({ agentId: process.env.AGENT_ID, api: new FishApi(), port: Number(process.env.PORT || 3e3) }).then((preview) => {
  console.log(`Open ${preview.url}`);
  const stop = () => {
    void preview.close();
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
