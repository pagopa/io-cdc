#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

# Named volumes are created root-owned
sudo chown node:node node_modules /home/node/.local/share/pnpm 2>/dev/null || true

corepack enable
pnpm install --frozen-lockfile
pnpm build

for app in backend-func support-func; do
  node .devcontainer/init-local-settings.mjs "apps/$app"
done
