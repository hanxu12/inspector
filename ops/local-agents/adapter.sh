#!/bin/sh
set -eu
umask 077
adapter=$(basename "$0")
case "$adapter" in
  claude-agent-acp) login="$HOME/.claude/.credentials.json" ;;
  codex-acp) login="$HOME/.codex/auth.json" ;;
  *) exit 2 ;;
esac

# A CLI can replace its symlink when it refreshes. Keep its local refresh
# until a new host login arrives, then use the host version on the next launch.
source_file="/run/inspector/$adapter.json"
stamp="$HOME/.$adapter.synced"
test -s "$source_file" || { echo "Sign in to $adapter on the host first." >&2; exit 1; }
mkdir -p "$(dirname "$login")"
if [ ! -s "$login" ] || [ "$source_file" -nt "$stamp" ]; then
  ln -sfn "$source_file" "$login"
  touch -r "$source_file" "$stamp"
fi
exec node "/opt/$adapter/dist/index.js" "$@"
