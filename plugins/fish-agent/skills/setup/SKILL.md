---
name: setup
description: Set up a newly installed Fish Agent plugin, connect the user's Fish API key privately, or diagnose missing tools and authentication errors.
---

# Set up Fish Agent

Welcome the user briefly: this plugin creates, tests, and publishes Fish Voice Agents from a local Codex chat. Each user connects their own Fish account. Tests and calls can consume Fish API credit.

First discover the actual `fish_agent_list_agents` tool and make a read-only request with `query.page_size: 1`. If successful, report the connection and ask what the user wants their agent to do. Do not create a demo agent or start a session as part of setup.

If the tools are missing, distinguish an unloaded tool server from an API authentication error. Inspect the plugin's startup error if available. The package requires a local desktop chat on macOS or Linux and Node.js 18+. Its bundled launcher checks standard Node locations. A full app restart may be needed after installation. Do not repeatedly ask for a key when tools have not loaded.

For missing or rejected credentials, direct the user to https://fish.audio/app/agents/api-keys?new=1. The key needs `agents:read` and the relevant Agents write permission for changes. The definitive check is the API response; a read check does not verify write access.

Have the user run the bundled `scripts/start-mcp.sh --setup` in their own interactive terminal, using the absolute path resolved from this installed skill's package root (two directories above this skill folder). The prompt hides the key and validates read access before saving. Do not request the key in chat, store it in the package, or enter a fabricated key. The credential file is `~/.config/fish-agent/api-key`, with owner-only permissions; `FISH_API_KEY` and `FISH_API_KEY_FILE` can override it in the MCP process environment.

After setup, repeat the read-only check. On `401`, ask for a refreshed key; on `403 api_key_scope_forbidden`, explain the exact missing scope; on network failure, diagnose connectivity before changing credentials. Preserve existing agents and the user's authorized scope.
