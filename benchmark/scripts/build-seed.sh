#!/usr/bin/env bash
# Builds seeds/<name>.bundle from reference/<name>/ (research R7):
#   tag `reference`  = the reference app as is;
#   tag `<variant>`  = reference + reference/<name>.variants/<variant>.patch (a seed variant for an
#                      add task, with the feature under test removed). A variant file with no
#                      "diff --git" line is a marker: the task starts from the reference itself
#                      (change tasks), so the tag points at the reference commit.
# Commits use a fixed author and date, so the same source always produces the same commits.
# Usage (inside WSL, from benchmark/): bash scripts/build-seed.sh S1-backoffice
set -euo pipefail
cd "$(dirname "$0")/.."
name=${1:?usage: build-seed.sh <reference name>}
src="reference/$name"
variants="reference/$name.variants"
[ -d "$src" ] || { echo "No reference app at $src"; exit 1; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export GIT_AUTHOR_NAME=bench GIT_AUTHOR_EMAIL=bench@localhost GIT_COMMITTER_NAME=bench GIT_COMMITTER_EMAIL=bench@localhost
export GIT_AUTHOR_DATE='2026-01-01T00:00:00Z' GIT_COMMITTER_DATE='2026-01-01T00:00:00Z'
g() { git -C "$work/repo" -c commit.gpgsign=false -c core.autocrlf=false "$@"; }

mkdir -p "$work/repo"
tar -C "$src" --exclude='node_modules' --exclude='dist' --exclude='*.tsbuildinfo' --exclude='test-results' --exclude='playwright-report' -cf - . | tar -C "$work/repo" -xf -
git init --quiet -b main "$work/repo"
g add -A
g commit --quiet -m "$name reference"
g tag reference

if [ -d "$variants" ]; then
  for patch in "$variants"/*.patch; do
    [ -e "$patch" ] || continue
    variant=$(basename "$patch" .patch)
    if ! grep -q "^diff --git " "$patch"; then
      g tag "$variant" reference
      continue
    fi
    g checkout --quiet -B "variant-$variant" reference
    g apply --index "$(realpath "$patch")"
    g commit --quiet -m "$name variant $variant"
    g tag "$variant"
  done
  g checkout --quiet main
fi

mkdir -p seeds
g bundle create --quiet "$(pwd)/seeds/$name.bundle" --all
echo "seeds/$name.bundle: tags $(g tag | tr '\n' ' ')"
