# Fish Agent for Codex

Build, test, and publish Fish Audio voice agents from a conversation in Codex.

Create an agent from a brief, refine its prompt and voice, run conversation tests, inspect results, publish a reviewed draft, and open a voice preview. Includes 22 MCP tools, onboarding, version inspection, and conversation history.

**Release candidate:** prepared for distribution, not yet published in the public plugin directory. Publisher identity and directory eligibility must be finalized before launch.

For the hosted ChatGPT marketplace version, see [hosted implementation and deployment](hosted/README.md). Its OAuth backend integration and live deployment are pending; the instructions below apply to the existing local desktop package.

## Requirements

- Codex desktop with local plugin support, using a local chat.
- macOS or Linux with Node.js 18+. A current Node LTS release is recommended. Windows is not supported by this release's shell launcher.
- Your own Fish Audio account and API key. Reads need `agents:read`; changes need the corresponding Agents write permission. Fish reports missing scopes.
- Internet access. Tests and voice calls can consume Fish API credit; see [pricing](https://docs.fish.audio/agents/pricing).

## Install the release ZIP

Extract the ZIP into a permanent folder. In a terminal opened in that folder, run:

```sh
sh scripts/install.sh
sh scripts/start-mcp.sh --setup
```

The installer registers this folder as a local marketplace and installs Fish Agent. Keep it for updates. Setup prompts for your own API key without displaying it, checks read access, and saves it with owner-only permissions. Get a key at [Fish API keys](https://fish.audio/app/agents/api-keys?new=1). Do not paste it into chat.

Fully quit and reopen Codex. Start a **local** chat, select **Fish Agent**, and ask:

> List my Fish agents.

Then try:

> Create a draft voice agent for my business. Help me write its prompt and a simulation test. Show me the results before publishing.

Each installation uses its owner's credentials. The ZIP contains no account keys or private agents.

## Capabilities

| Workflow | Capabilities |
| --- | --- |
| Build | Create agents; read and patch draft prompts, voice, and other settings |
| Test | Create/edit tests, discover test tools, start batches, inspect verdicts and transcripts |
| Publish | Publish with a checked draft hash; inspect published versions |
| Preview | Open draft calls in Fish's console or local browser previews of published agents |
| Review | Read conversation history and discover agent language models |

The plugin can reference existing knowledge sources and tools. It does not provision them, buy phone numbers, place outbound phone calls, delete agents, or host agents publicly.

Tests use the draft. Single-turn and tool tests can execute real webhooks; simulations mock tools by default. Publishing changes the version used by new sessions. The adapter does not automatically retry mutations after timeouts.

## Voice preview

Draft previews use **Test call** in Fish's console. Published previews open a local page with Fish's official widget. Opening the page creates no session; you choose when to start a call. Microphone permission and Fish credit are required. Keep the Codex connection open during the preview.

Standalone published preview:

```sh
AGENT_ID=your_agent_id sh scripts/start-mcp.sh --preview
```

## Credentials and privacy

Setup stores your key at `~/.config/fish-agent/api-key`. Run setup again to replace it. `FISH_API_KEY` in the MCP process environment takes priority, followed by `FISH_API_KEY_FILE`, then the saved file. An unrelated terminal's exported variables may not reach the desktop app.

Requests go directly to Fish. Read [DATA-HANDLING.md](DATA-HANDLING.md) for storage, API traffic, transcripts, and preview dependencies. Uninstalling does not revoke the Fish key or remove its file; revoke the key in Fish and remove the file when no longer needed.

## Troubleshooting

| Symptom | Next step |
| --- | --- |
| Plugin appears, tools missing | Use a local chat; restart Codex; inspect startup errors. Confirm Node is installed. The launcher checks Homebrew/system paths before PATH. |
| Missing credentials or 401 | Run setup with a fresh key. |
| 403 missing scope | Grant the exact permission Fish names; read access does not permit changes. |
| 402 insufficient credit | Review your Fish API balance before retrying. |
| 409 draft changed | Reread and review the draft before publishing again. |
| Preview cannot connect | Confirm the agent is published, microphone access is allowed, and credit/network access are available. |
| Write times out | Inspect the resource/history before retrying; it may have succeeded. |

## Development

Source includes tests and packaging scripts; the release ZIP contains the bundled runtime and user-facing files only.

```sh
npm ci
npm run release
```

Tests use a mocked API and an isolated test home; they do not use your saved key or spend credits. Preview tests need loopback binding. The official OpenAPI contract hash is in `src/contract.json`. Refresh deliberately using `scripts/generate-contract.mjs` and the current [Fish schema](https://docs.fish.audio/api-reference/openapi.json).

The ZIP is under `artifacts/`. The development and release marketplaces are separate. Third-party notices are bundled in `dist/THIRD_PARTY_NOTICES.txt`.
