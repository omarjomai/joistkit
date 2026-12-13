#!/usr/bin/env bash
# Copies the toolkit from the Windows tree into a WSL folder, so the shell end-to-end tests (Docker,
# Playwright) run with Linux node_modules. The Windows tree stays the only source: the copy is
# overwritten on every sync and never edited. Same approach as spec 002's sync-kit.sh (T079).
#   KIT_SRC  default: this repository (the folder above this script), as seen from WSL
#   KIT_DST  default: $HOME/joistkit
# Usage (inside WSL, Node 24 on PATH): bash scripts/sync-wsl.sh
set -euo pipefail

src=${KIT_SRC:-$(cd "$(dirname "$0")/.." && pwd)}
dst=${KIT_DST:-$HOME/joistkit}
[ -f "$src/packages/cli/src/main.ts" ] || { echo "No toolkit at KIT_SRC=$src" >&2; exit 1; }
[ "$(realpath "$src")" != "$(realpath -m "$dst")" ] || { echo "KIT_SRC and KIT_DST are the same folder" >&2; exit 1; }
if [ -d "$dst" ] && [ -n "$(ls -A "$dst")" ] && [ ! -f "$dst/packages/cli/src/main.ts" ]; then
  echo "Refusing to sync into $dst: not empty and not a toolkit copy" >&2; exit 1
fi
command -v pnpm >/dev/null || { echo "pnpm not found on PATH (load Node 24 first, e.g. nvm use 24)" >&2; exit 1; }
mkdir -p "$dst"
# Only the toolkit: no benchmark kit (except its package.json and rule-freeze script, which the
# template test compares with), no specs (except the 004 and 004b contracts, which the misuse
# catalog tests read), no editor or agent folders.
rsync -rlt --delete --chmod=D755,F644 \
  --exclude='node_modules/' --exclude='/.sync-source' --exclude='dist/' --exclude='test-results/' --exclude='playwright-report/' \
  --include='/specs/' \
  --include='/specs/004-composition-primitives/' --include='/specs/004-composition-primitives/contracts/***' \
  --include='/specs/004b-web-primitives/' --include='/specs/004b-web-primitives/contracts/***' \
  --include='/benchmark/' --include='/benchmark/package.json' --include='/benchmark/scripts/' --include='/benchmark/scripts/snapshot-semgrep-rules.sh' \
  --exclude='/benchmark/**' --exclude='/specs/**' --exclude='/.specify/' --exclude='/.claude/' --exclude='/.agents/' \
  --exclude='/*.md' \
  "$src/" "$dst/"
# Where the copy came from, so a test can check that no generated app mentions it.
realpath "$src" > "$dst/.sync-source"
cd "$dst"
pnpm install --frozen-lockfile --reporter=silent
echo "synced $src -> $dst"
