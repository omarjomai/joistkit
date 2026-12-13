#!/usr/bin/env bash
# One-time agent isolation setup (research R2). Run inside WSL2 from the operator account:
#   sudo bash scripts/setup-isolation.sh
# Then restart WSL from Windows (`wsl --shutdown`) so mount options and group membership apply,
# and run `bash scripts/check-env.sh`.
set -euo pipefail

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo from the operator account"; exit 1; }
op=${SUDO_USER:?Run via sudo from the operator account, not as root directly}
root=${BENCH_WORK_DIR:-/srv/bench-work}
op_uid=$(id -u "$op"); op_gid=$(id -g "$op")

getent group docker >/dev/null || { echo "Docker group missing: enable Docker Desktop WSL integration first"; exit 1; }

install -d -o root -g root -m 0755 "$root"
for agent in claude-code codex; do
  user="bench-$agent"
  id "$user" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$user"
  chmod 0700 "/home/$user"
  # Agents build and run their app with Docker. Residual risk: docker access is root-equivalent; the
  # isolation stops accidental reads, not a deliberate escape. Stated in the baseline report.
  usermod -aG docker "$user"
  usermod -aG "$user" "$op" # operator joins the agent's private group to share its workspaces
  install -d -o "$op" -g "$user" -m 2770 "$root/$agent" "$root/$agent/runs" "$root/$agent/home"
done
install -d -o "$op" -g "$op_gid" -m 0700 "$root/rechecks"
chmod 0700 "/home/$op"

cat > /etc/sudoers.d/bench-agents <<EOF
# Benchmark harness: the operator launches agents as their isolated users, passing only named variables.
$op ALL=(bench-claude-code,bench-codex) NOPASSWD:SETENV: ALL
EOF
chmod 0440 /etc/sudoers.d/bench-agents
visudo -cf /etc/sudoers.d/bench-agents >/dev/null

# Windows drives readable only by the operator, so agents cannot reach benchmark/ on /mnt/c.
wanted="metadata,uid=$op_uid,gid=$op_gid,umask=077"
if grep -qE '^\s*options\s*=.*umask=077' /etc/wsl.conf 2>/dev/null; then
  echo "/etc/wsl.conf already restricts /mnt/c"
elif grep -q '^\[automount\]' /etc/wsl.conf 2>/dev/null; then
  echo "ACTION: /etc/wsl.conf has an [automount] section; set in it:  options = \"$wanted\""
else
  printf '\n[automount]\noptions = "%s"\n' "$wanted" >> /etc/wsl.conf
  echo "Added [automount] options to /etc/wsl.conf"
fi

echo "Done. Restart WSL (from Windows: wsl --shutdown), then run: bash scripts/check-env.sh"
