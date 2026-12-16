#!/usr/bin/env bash
# Sets up MCPJam Inspector with the eval MCP servers on a fresh Ubuntu 24.04
# machine with no desktop (an OrbStack VM on a Mac, or a cloud server).
#
# Run it as a normal user with sudo, not as root. On a new machine, fetch it
# first:
#   curl -fsSLO https://raw.githubusercontent.com/hanxu12/inspector/main/mcpjam-inspector/scripts/server-setup.sh
#
#   bash server-setup.sh install   install tools, clone, npm install
#   bash server-setup.sh start     run scripts/bootstrap-local.sh in tmux
#   bash server-setup.sh link      print the MCPJam link (with its #token=)
#   bash server-setup.sh status    show what is running
#
# Full guide: mcpjam-inspector/docs/local-secrets.md, "Run on an Ubuntu
# machine".
#
# Credentials never go in this script: copy the eval.env block from the
# credentials doc to ~/.mcpjam/eval.env yourself. Safe to run again.
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/hanxu12/inspector.git}"
APP_DIR="${APP_DIR:-$HOME/workplace/inspector}"
NODE_MAJOR="${NODE_MAJOR:-22}"
# Machines with less memory than this get a swap file, so npm install and
# the dev servers are not killed for lack of memory.
MIN_MEMORY_MB="${MIN_MEMORY_MB:-4000}"
SWAP_SIZE="${SWAP_SIZE:-3G}"

step() { printf '\n==> %s\n' "$*"; }
LOCAL_BIN_LINE='export PATH="$HOME/.local/bin:$PATH"'
die() { printf 'Error: %s\n' "$*" >&2; exit 1; }

load_node() {
  export NVM_DIR="$HOME/.nvm"
  # shellcheck disable=SC1091
  [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
  export PATH="$HOME/.local/bin:$PATH"
}

install() {
  [ "$(id -u)" -ne 0 ] || die "run as a normal user with sudo, not as root"
  grep -q 'VERSION_ID="24.04"' /etc/os-release || echo "Warning: tested on Ubuntu 24.04 only"

  step "System packages"
  sudo apt-get update -y
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y git curl tmux build-essential python3

  local mem_mb
  mem_mb=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
  if [ "$mem_mb" -lt "$MIN_MEMORY_MB" ] && [ ! -f /swapfile-mcpjam ]; then
    step "Adding $SWAP_SIZE swap (memory is ${mem_mb} MB)"
    sudo fallocate -l "$SWAP_SIZE" /swapfile-mcpjam
    sudo chmod 600 /swapfile-mcpjam
    sudo mkswap /swapfile-mcpjam
    sudo swapon /swapfile-mcpjam
    grep -q swapfile-mcpjam /etc/fstab || echo '/swapfile-mcpjam none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
  fi

  step "Node $NODE_MAJOR (nvm)"
  if [ ! -s "$HOME/.nvm/nvm.sh" ]; then
    curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
  fi
  load_node
  nvm install "$NODE_MAJOR"
  nvm alias default "$NODE_MAJOR"

  step "uv (runs the arXiv and DuckDuckGo servers)"
  command -v uvx >/dev/null || curl -LsSf https://astral.sh/uv/install.sh | sh
  # MCPJam launches uvx from the shell that starts dev:eval, so every new
  # shell, login or not, needs ~/.local/bin on its PATH.
  local rc
  for rc in "$HOME/.profile" "$HOME/.bashrc"; do
    grep -qxF "$LOCAL_BIN_LINE" "$rc" 2>/dev/null || echo "$LOCAL_BIN_LINE" >>"$rc"
  done
  load_node
  command -v uvx >/dev/null || die "uvx is not on PATH after installing uv"

  step "Code"
  if [ -d "$APP_DIR/.git" ]; then
    git -C "$APP_DIR" pull --ff-only
  else
    mkdir -p "$(dirname "$APP_DIR")"
    git clone "$REPO_URL" "$APP_DIR"
  fi

  step "npm install (10 to 20 minutes on a small machine)"
  cd "$APP_DIR"
  # The Electron desktop client is not needed to run the web UI.
  ELECTRON_SKIP_BINARY_DOWNLOAD=1 NODE_OPTIONS=--max-old-space-size=1536 npm install

  step "Done"
  if [ -z "$(git config --global user.email || true)" ]; then
    echo "Git has no identity yet; set it before committing or applying patches:"
    echo "  git config --global user.name \"Your Name\""
    echo "  git config --global user.email \"you@example.com\""
  fi
  if [ -f "$HOME/.mcpjam/eval.env" ]; then
    echo "Found ~/.mcpjam/eval.env."
  else
    echo "Next: copy the eval.env block from the credentials doc to ~/.mcpjam/eval.env"
    echo "      (mkdir -p ~/.mcpjam && nano ~/.mcpjam/eval.env && chmod 600 ~/.mcpjam/eval.env)"
  fi
  echo "Then, once in the foreground (sign-ins and questions; Ctrl+C when MCPJam is up):"
  echo "      cd $APP_DIR/mcpjam-inspector && bash scripts/bootstrap-local.sh"
  echo "      (on a server, first run on your laptop: ssh -N -L 33418:localhost:33418 <server>)"
  echo "Then: bash $0 start && bash $0 link"
}

start() {
  load_node
  [ -f "$HOME/.mcpjam/eval.env" ] || die "no ~/.mcpjam/eval.env; run install and copy it first"
  command -v uvx >/dev/null || die "uvx is not on PATH; run install again"
  cd "$APP_DIR/mcpjam-inspector"
  if tmux has-session -t mcpjam 2>/dev/null; then
    echo "Already running. Attach with: tmux attach -t mcpjam"
    return
  fi
  # bootstrap-local.sh stores the credentials, keeps tokens fresh and starts
  # dev:eval. In the background it can neither ask questions nor sign in, so
  # run it once in the foreground first (see the guide).
  tmux new-session -d -s mcpjam -n dev \
    "bash -lc 'bash scripts/bootstrap-local.sh --no-prompt --no-login; exec bash'"
  echo "Started in tmux session 'mcpjam'."
  echo "Print the MCPJam link once it is up (about a minute): bash $0 link"
}

link() {
  # The link carries the session token: share it only with people who may
  # use every credential in eval.env.
  local url
  url=$(tmux capture-pane -p -S -5000 -t mcpjam:dev 2>/dev/null |
    grep -o 'http://localhost:5173[^ ]*token=[^ ]*' | tail -1 || true)
  [ -n "$url" ] || die "no link yet; wait a minute after start, or check: tmux attach -t mcpjam"
  echo "$url"
}

status() {
  tmux ls 2>/dev/null || echo "No tmux session running."
  free -h
  df -h /
}

case "${1:-}" in
  install) install ;;
  start) start ;;
  link) link ;;
  status) status ;;
  *) echo "Usage: bash $0 {install|start|link|status}"; exit 1 ;;
esac
