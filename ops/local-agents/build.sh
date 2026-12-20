#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
# Send only committed files to the builder. In particular, exclude local profiles.
git archive HEAD | docker build -f mcpjam-inspector/Dockerfile \
  --build-arg VITE_MCPJAM_HOSTED_MODE=false --build-arg MCPJAM_BUILD_SURFACE=local \
  -t inspector-local-agents:local -
