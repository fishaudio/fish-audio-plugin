// src/setup-key.mjs
var import_node_readline = require("node:readline");
var import_promises = require("node:fs/promises");
var import_node_path2 = require("node:path");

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

// src/setup-key.mjs
async function main() {
  if (!process.stdin.isTTY) throw new Error("Run this command in an interactive terminal. Do not put the key in a command argument or chat.");
  console.log("Create or copy a key at https://fish.audio/app/agents/api-keys?new=1");
  process.stdout.write("Fish API key (hidden; Enter to save, Ctrl+C to cancel): ");
  (0, import_node_readline.emitKeypressEvents)(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  const key = await new Promise((resolve) => {
    let value = "";
    function finish(result) {
      process.stdin.off("keypress", onKey);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\n");
      resolve(result);
    }
    function onKey(str, key2 = {}) {
      if (key2.ctrl && key2.name === "c") return finish(null);
      if (key2.name === "return" || key2.name === "enter") return finish(value.trim());
      if (key2.name === "backspace") value = value.slice(0, -1);
      else if (str && !key2.ctrl && !key2.meta) value += str.replace(/[\x00-\x1f\x7f]/g, "");
    }
    process.stdin.on("keypress", onKey);
  });
  if (!key) {
    console.log("Cancelled; no credential was changed.");
    return;
  }
  await new FishApi({ key: () => key }).request("get", "/agents", { query: { page_size: 1 } });
  await (0, import_promises.mkdir)((0, import_node_path2.dirname)(defaultKeyPath), { recursive: true, mode: 448 });
  const temporary = defaultKeyPath + "." + process.pid + ".tmp";
  await (0, import_promises.writeFile)(temporary, key + "\n", { mode: 384, flag: "wx" });
  await (0, import_promises.chmod)(temporary, 384);
  await (0, import_promises.rename)(temporary, defaultKeyPath);
  console.log(`Authentication passed. Saved the key privately to ${defaultKeyPath}. The plugin reads it on the next API request.`);
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
