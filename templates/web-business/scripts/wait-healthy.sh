#!/usr/bin/env bash
# Waits until the app container reports healthy (120 s). It is the "healthy" entry of
# joist.checks.json, which sets the compose project and port that CI and verify use.
set -euo pipefail
cd "$(dirname "$0")/.."

HEALTH_TIMEOUT=120

app=$(docker compose ps -q app)
for ((i = 0; i < HEALTH_TIMEOUT; i++)); do
  status=$(docker inspect -f '{{.State.Health.Status}}' "$app" 2>/dev/null || echo missing)
  [ "$status" = healthy ] && break
  if [ "$status" = unhealthy ] || [ "$(docker inspect -f '{{.State.Status}}' "$app" 2>/dev/null)" = exited ]; then
    docker compose logs app >&2
    echo "The app container is $status." >&2
    exit 1
  fi
  sleep 1
done
[ "$status" = healthy ] || { docker compose logs app >&2; echo "Not healthy after ${HEALTH_TIMEOUT} s." >&2; exit 1; }
echo "healthy after ${i} s"
