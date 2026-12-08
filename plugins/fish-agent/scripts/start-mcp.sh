#!/bin/sh
set -eu
# macOS desktop launches do not necessarily inherit the interactive shell PATH.
plugin_root=${PLUGIN_ROOT:-$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)}
entrypoint=server.cjs
case "${1:-}" in
  '') ;;
  --setup) entrypoint=setup-key.cjs ;;
  --preview) entrypoint=preview.cjs ;;
  *) echo 'Usage: start-mcp.sh [--setup|--preview]' >&2; exit 2 ;;
esac
for node_executable in /opt/homebrew/bin/node /usr/local/bin/node /usr/bin/node; do
  if [ -x "$node_executable" ] && "$node_executable" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 18 ? 0 : 1)' >/dev/null 2>&1; then
    exec "$node_executable" "$plugin_root/dist/$entrypoint"
  fi
done
if command -v node >/dev/null 2>&1 && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 18 ? 0 : 1)' >/dev/null 2>&1; then
  exec node "$plugin_root/dist/$entrypoint"
fi
echo 'Fish Agent requires Node.js 18+; install Node and reconnect the plugin.' >&2
exit 127
