#!/usr/bin/env bash
# The CI sequence. The hosted workflow (.github/workflows/ci.yml) runs this same script, so local
# CI (`pnpm ci:local` or `bash scripts/ci.sh`) and hosted CI cannot drift apart.
# Step 0 is the preflight: this script checks that Node.js 24 is there, then scripts/checks.mjs
# checks the other tools. Steps 1 to N are the entries of joist.checks.json, in order. Any
# failure stops the run, and the "always" entries (they remove the containers) still run.
# The container steps use their own compose project and port, so an app you started with
# `docker compose up` keeps running and is never touched.
set -euo pipefail
cd "$(dirname "$0")/.."

fail() { printf 'CI preflight failed: %s\n' "$1" >&2; exit 1; }

printf '\n== CI step 0: preflight (Node.js 24, then the tools the check list names)\n'
command -v node >/dev/null || fail 'Node.js 24 or newer is required (node not found)'
node_major=$(node -p 'process.versions.node.split(".")[0]')
[ "$node_major" -ge 24 ] || fail "Node.js 24 or newer is required (found $(node --version))"

# The security scan's rule set is downloaded once and kept (scripts/security-rules.mjs). The download
# needs the app's packages, so when the file is missing they are installed first (step 1 then finds
# them in place).
if [ ! -f config/semgrep-rules.yml ]; then
  printf -- '-- the security rule set is missing: downloading it (pnpm security:rules)\n'
  pnpm install --frozen-lockfile || fail 'pnpm install failed, so the security rule set could not be downloaded'
  node scripts/security-rules.mjs || fail 'the security rule set could not be downloaded (run: pnpm security:rules)'
fi

exec node scripts/checks.mjs
