#!/usr/bin/env bash
# Keeps the WSL copy of the kit in step with the Windows tree (task T079, readiness.md).
# The Windows tree is the source of record for every input (tasks, seeds, config, harness, docs).
# Every `bench` command runs in the copy: the Linux node_modules cannot live in the Windows tree,
# and builds over /mnt/c are slow. Outputs are written only in the copy and mirrored back.
#   in   Windows tree -> copy, deleting what the tree no longer has (outputs and node_modules are
#        kept), then `pnpm install --frozen-lockfile` if node_modules is missing or the lockfile changed
#   out  copy -> Windows tree: validation.json, manifest.json and results/ (nothing deleted there)
# KIT_SRC and KIT_DST (default $HOME/bench-kit) override the two folders. KIT_SRC defaults to the
# kit this script belongs to; run from the copy, it defaults to the source recorded by the last `in`
# (.kit-source in the copy).
# Usage (inside WSL as the operator, from either folder): bash scripts/sync-kit.sh in|out
set -euo pipefail

dst=${KIT_DST:-$HOME/bench-kit}
self=$(cd "$(dirname "$0")/.." && pwd)
if [ -n "${KIT_SRC:-}" ]; then
  src=$KIT_SRC
elif [ "$(realpath "$self")" != "$(realpath -m "$dst")" ]; then
  src=$self
elif [ -f "$dst/.kit-source" ]; then
  src=$(cat "$dst/.kit-source")
else
  src=""
fi
mode=${1:-}
case "$mode" in in | out) ;; *) echo "usage: sync-kit.sh in|out" >&2; exit 2 ;; esac

# An empty or wrong source would make `in` delete the whole copy.
[ -f "$src/package.json" ] && [ -f "$src/harness/src/cli.ts" ] ||
  { echo "No kit at KIT_SRC=$src (expected the Windows benchmark/ folder as seen from WSL); set KIT_SRC" >&2; exit 1; }
[ "$(realpath "$src")" != "$(realpath -m "$dst")" ] || { echo "KIT_SRC and KIT_DST are the same folder: $src" >&2; exit 1; }

if [ "$mode" = in ]; then
  if [ -d "$dst" ] && [ -n "$(ls -A "$dst")" ] && [ ! -f "$dst/harness/src/cli.ts" ]; then
    echo "Refusing to sync into $dst: it is not empty and holds no kit copy" >&2; exit 1
  fi
  command -v pnpm >/dev/null || { echo "pnpm not found on PATH (load Node 24 first, e.g. nvm use 24)" >&2; exit 1; }
  mkdir -p "$dst"
  # Outputs are anchored to the kit root; node_modules and test reports are excluded at any depth.
  # Excluded paths are never deleted from the copy (no --delete-excluded).
  changes=$(rsync -rlt --delete --chmod=D755,F644 --itemize-changes \
    --exclude='node_modules/' --exclude='/results/' --exclude='/validation.json' --exclude='/manifest.json' \
    --exclude='test-results/' --exclude='playwright-report/' --exclude='/.impeccable/' --exclude='/.kit-source' \
    "$src/" "$dst/")
  realpath "$src" > "$dst/.kit-source"
  echo "sync in: $(printf '%s' "$changes" | grep -c . || true) change(s), $src -> $dst"
  [ -z "$changes" ] || printf '%s\n' "$changes" | sed -n '1,20p;21s/.*/.../p'
  # The stamp lives inside node_modules, so a new or failed install never looks current.
  stamp="$dst/node_modules/.sync-kit-lock"
  lock=$(sha256sum < "$dst/pnpm-lock.yaml" | cut -d' ' -f1)
  if [ -f "$stamp" ] && [ "$(cat "$stamp")" = "$lock" ]; then
    echo "node_modules up to date (pnpm-lock.yaml unchanged)"
  else
    (cd "$dst" && pnpm install --frozen-lockfile)
    echo "$lock" > "$stamp"
  fi
else
  [ -f "$dst/harness/src/cli.ts" ] || { echo "No kit copy at KIT_DST=$dst (run: bash scripts/sync-kit.sh in)" >&2; exit 1; }
  for f in validation.json manifest.json; do
    if [ -f "$dst/$f" ]; then
      rsync -t "$dst/$f" "$src/$f"
      echo "copied $f"
    fi
  done
  if [ -d "$dst/results" ]; then
    # .lane-active marks a lane in use; a copy of it would outlive the lane.
    rsync -rt --exclude='.lane-active' "$dst/results/" "$src/results/"
    echo "mirrored results/ ($(find "$dst/results" -type f ! -name .lane-active | wc -l) file(s))"
  fi
  echo "sync out: $dst -> $src"
fi
