#!/bin/sh
set -eu
plugin_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
codex_cli=$(command -v codex || true)
if [ -z "$codex_cli" ] || ! "$codex_cli" --version >/dev/null 2>&1; then
  codex_cli=/Applications/Codex.app/Contents/Resources/codex-cli/bin/codex
fi
if [ ! -x "$codex_cli" ]; then
  echo 'Install Codex desktop or the Codex CLI, then run this installer again.' >&2
  exit 1
fi
"$codex_cli" plugin marketplace add "$plugin_root"
"$codex_cli" plugin add fish-agent@fish-agent-release
printf '\nFish Agent is installed. Keep this folder for updates.\n'
printf 'Next: run sh "%s/scripts/start-mcp.sh" --setup to enter your own Fish key privately.\n' "$plugin_root"
printf 'Then restart Codex, open a local chat, and select Fish Agent.\n'
