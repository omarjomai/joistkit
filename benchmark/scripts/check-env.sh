#!/usr/bin/env bash
# Verifies the benchmark environment and agent isolation (research R1, R2).
# Run inside WSL2 Ubuntu from benchmark/ as the operator: bash scripts/check-env.sh
# `bench run` repeats the isolation probes before every run and refuses to start if one fails.
set -u
cd "$(dirname "$0")/.."

fails=0
ok()   { printf 'PASS  %s\n' "$1"; }
bad()  { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }
json() { node -e "process.stdout.write(String(require('./$1')['$2']))"; }
root=${BENCH_WORK_DIR:-/srv/bench-work}
kit=$(pwd)

[ "$(uname -s)" = "Linux" ] && ok "running on Linux (WSL)" || bad "must run inside WSL2 Ubuntu"

node_major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
[ "$node_major" -ge 24 ] && ok "node $(node --version)" || bad "Node.js >= 24 required (found ${node_major})"
command -v pnpm >/dev/null && ok "pnpm $(pnpm --version)" || bad "pnpm missing"
docker info >/dev/null 2>&1 && ok "docker $(docker --version | cut -d' ' -f3 | tr -d ,)" || bad "docker not reachable"
command -v semgrep >/dev/null && ok "semgrep $(semgrep --version)" || bad "semgrep missing (sudo apt install pipx && pipx install semgrep==1.180.0)"
command -v git >/dev/null && ok "git $(git --version | cut -d' ' -f3)" || bad "git missing"
# Acceptance checks that drive pages need a browser; request-only checks do not.
ls "${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}" 2>/dev/null | grep -q '^chromium'   && ok "playwright chromium installed"   || bad "playwright chromium missing (sudo pnpm exec playwright install-deps chromium && pnpm exec playwright install chromium)"
[ -r "$kit/stack-profile.md" ] && ok "operator can read the kit" || bad "operator cannot read $kit"

# Rounded: `memory=16GB` in .wslconfig leaves the kernel slightly under 16 GiB.
ram_gb=$(awk '/MemTotal/ {printf "%.0f", $2/1024/1024}' /proc/meminfo)
[ "$ram_gb" -ge 16 ] && ok "RAM ${ram_gb} GB" || bad "RAM ${ram_gb} GB < 16 GB (two concurrent lanes)"

agents=(claude-code codex)
for agent in "${agents[@]}"; do
  cfg="config/agents/$agent.json"
  user=$(json "$cfg" user); cmd=$(json "$cfg" command); want=$(json "$cfg" version); model=$(json "$cfg" model)
  as() { sudo -n -H -u "$user" -- "$@"; }

  if ! id "$user" >/dev/null 2>&1; then bad "user $user missing (sudo bash scripts/setup-isolation.sh)"; continue; fi
  if [ "$(as whoami 2>/dev/null)" != "$user" ]; then bad "cannot run as $user with sudo -n (sudoers rule)"; continue; fi
  ok "$agent runs as $user"

  got=$(as "$cmd" --version 2>/dev/null | head -1)
  case "$got" in *"$want"*) ok "$agent $want (as $user)" ;; *) bad "$agent as $user reports '$got', pinned $want" ;; esac
  [ -n "$model" ] && ok "$agent model pinned: $model" || bad "$agent model not pinned in $cfg"

  # Toolchain the agent itself needs to build and test its app (analysis R3).
  agent_node=$(as node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
  [ "$agent_node" -ge 24 ] 2>/dev/null && ok "$user has node $agent_node" || bad "$user cannot run Node.js >= 24 (install it system-wide)"
  as pnpm --version >/dev/null 2>&1 && ok "$user has pnpm" || bad "$user cannot run pnpm (system-wide corepack enable pnpm)"
  as docker info >/dev/null 2>&1 && ok "$user can use docker" || bad "$user cannot use docker (docker group; re-login after setup)"

  # Login (analysis R1): an API key passed from the operator's shell, or a one-time login stored in
  # the agent's isolated home. Presence is checked here; the smoke run proves it works.
  key=""
  for name in $(json "$cfg" secretEnv | tr ',' ' '); do [ -n "${!name:-}" ] && key=$name; done
  case "$agent" in claude-code) cred="$root/$agent/home/.credentials.json" ;; codex) cred="$root/$agent/home/auth.json" ;; esac
  if [ -n "$key" ]; then ok "$agent login: API key \$$key"
  elif as test -s "$cred"; then ok "$agent login: stored in $cred"
  else bad "$agent has no login: export $(json "$cfg" secretEnv | tr ',' ' or ') or log in once as $user (see specs/002-benchmark-baseline/readiness.md)"
  fi

  as test -w "$root/$agent/runs" && ok "$user can write $root/$agent/runs" || bad "$user cannot write $root/$agent/runs"
  [ -w "$root/$agent/runs" ] && ok "operator can write $root/$agent/runs" || bad "operator cannot write $root/$agent/runs (re-login after setup?)"

  others=()
  for other in "${agents[@]}"; do [ "$other" != "$agent" ] && others+=("$root/$other"); done
  for p in "$kit" "$kit/tasks/_support/app.ts" /mnt/c "$HOME" "${others[@]}"; do
    if as test -r "$p" -o -x "$p"; then bad "$user can read or traverse $p"; else ok "$user cannot reach $p"; fi
  done
done

[ "$fails" -eq 0 ] && { echo "Environment OK"; exit 0; } || { echo "$fails check(s) failed"; exit 1; }
