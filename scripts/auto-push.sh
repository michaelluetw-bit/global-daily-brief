#!/bin/zsh
set -euo pipefail

REPO="/Users/michael/Documents/global-daily-brief"
NODE_BIN="/Users/michael/.local/node/node-v22.23.2-darwin-arm64/bin/node"
if [[ ! -x "$NODE_BIN" ]]; then
  NODE_BIN="$(command -v node || true)"
fi

cd "$REPO"

# Only act when data files have uncommitted changes
if [[ -z "$(git status --porcelain data/)" ]]; then
  exit 0
fi

"$NODE_BIN" scripts/validate-editions.mjs
"$NODE_BIN" scripts/validate-morning.mjs

TODAY="$(date +%Y-%m-%d)"
git add data/morning-briefs.js data/editions.js 2>/dev/null || git add data/
if git diff --cached --quiet; then
  exit 0
fi

git commit -m "chore(brief): auto-update daily brief ${TODAY}"
git push origin main
