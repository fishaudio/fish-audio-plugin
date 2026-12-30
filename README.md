# Fish Audio plugin for Claude and Codex

The Fish Audio plugin brings [Fish Audio](https://fish.audio) speech generation, voice cloning, transcription and Story Studio into Claude (claude.ai, Cowork, Claude Code) and OpenAI Codex / ChatGPT. It bundles:

- the Fish Audio connector, the remote MCP server at `https://api.fish.audio/mcp` (OAuth sign-in, no API key)
- the `fish-audio` skill, which teaches the agent the workflows around the connector's tools
- the `fish-audio-sdk` and `fish-audio-api` skills for writing code against Fish Audio

See [plugins/fish-audio/README.md](plugins/fish-audio/README.md) for what it does and what data it sends.

## Fish Voice Agent (CLI)

[Fish Voice Agent](plugins/fish-voice-agents/) works in Claude Code and local Codex sessions with the Fish Audio CLI. It uses your local CLI sign-in and includes no MCP server. Install `fish-voice-agents@fish-audio` from the marketplaces below. For setup and examples, see the [plugin guide](plugins/fish-voice-agents/README.md).

## Fish Agent for Codex

**Hosted ChatGPT version:** the [hosted service and deployment guide](plugins/fish-agent/hosted/README.md) covers the OAuth-based public-marketplace build. Code and packaging are available; production API/OAuth integration and deployment are pending. The installation below still uses the local desktop version.

The separate **Fish Agent** plugin creates, configures, tests, publishes, and previews Fish Audio real-time voice agents. It includes 22 local MCP tools and setup/workflow skills. See [its guide](plugins/fish-agent/README.md) and [data-handling disclosure](plugins/fish-agent/DATA-HANDLING.md).

Fish Agent is a release candidate for **local Codex desktop chats on macOS/Linux**, with Node.js 18+ and each user's own Fish API key. It is not included in the Claude marketplace or published in the public OpenAI plugin directory. Tests and voice calls can consume Fish API credit.

```sh
codex plugin marketplace add fishaudio/fish-audio-plugin
codex plugin add fish-agent@fish-audio
```

After installation, fully restart Codex, select **Fish Agent** in a local chat, and ask it to help you connect. The setup skill points to the installed package's hidden terminal key prompt. Do not paste API keys into chat. If using a checkout, run `sh plugins/fish-agent/scripts/start-mcp.sh --setup` to configure the same private credential file.

## Install

**Claude Code**

```text
/plugin marketplace add fishaudio/fish-audio-plugin
/plugin install fish-audio@fish-audio
```

The first tool call opens a browser to sign in to Fish Audio.

**claude.ai and Cowork**

Go to **Customize > Plugins > Add > Add marketplace**, enter `fishaudio/fish-audio-plugin`, install **Fish Audio**, then connect it from the plugin's **Connectors** tab.

**Codex**

```bash
codex plugin marketplace add fishaudio/fish-audio-plugin
codex plugin add fish-audio@fish-audio
codex mcp login fish-audio
```

In the Codex app, install **Fish Audio** from the plugin list and sign in when prompted.

## Layout

```text
.claude-plugin/marketplace.json     Claude marketplace
.agents/plugins/marketplace.json    Codex marketplace
plugins/fish-audio/
  .claude-plugin/plugin.json        Claude manifest
  .codex-plugin/plugin.json         Codex / ChatGPT manifest and listing metadata
  .mcp.json                         Fish Audio connector, shared by both
  skills/                           shared by both
  assets/                           Codex / ChatGPT listing icons
scripts/sync-docs-skills.sh         refresh fish-audio-sdk and fish-audio-api
plugins/fish-agent/                Codex Voice Agents plugin, source, bundled runtime, tests
```

`skills/fish-audio-sdk` and `skills/fish-audio-api` are mirrored from [fishaudio/docs](https://github.com/fishaudio/docs/tree/main/.mintlify/skills); edit them there. The `Sync docs skills` workflow checks daily and commits any change to main with a patch version bump; run `scripts/sync-docs-skills.sh` to sync by hand.

## Develop

```bash
claude plugin validate plugins/fish-audio
claude --plugin-dir plugins/fish-audio
```

Bump `version` in both manifests on every release.

For Fish Agent, run `npm ci && npm run release` from `plugins/fish-agent/`. This builds the runtime, runs isolated tests, validates metadata, packages a ZIP, and checks the extracted release. Commit the rebuilt `dist/` so marketplace installations do not require npm. See [launch readiness](plugins/fish-agent/release/LAUNCH.md) for public-directory requirements.
