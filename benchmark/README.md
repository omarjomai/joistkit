# Codebase benchmark kit

Measures how plain coding agents (Claude Code, Codex) perform on 10 fixed business-app tasks,
first without Codebase (baseline, spec 002) and later with it (spec 014).

- Protocol: [protocol.md](protocol.md)
- Testing the kit: [TESTING.md](TESTING.md)
- Run guide: [specs/002-benchmark-baseline/quickstart.md](../specs/002-benchmark-baseline/quickstart.md)
- Commands: [specs/002-benchmark-baseline/contracts/bench-cli.md](../specs/002-benchmark-baseline/contracts/bench-cli.md)

Everything runs inside WSL2 Ubuntu with Docker. Each agent runs as its own Linux user in
`/srv/bench-work/<agent>/`, and cannot read this folder or the kit copy.

This folder is the source of record for every input; edit inputs only here. Commands run in the
WSL copy `~/bench-kit`, and outputs (`validation.json`, `manifest.json`, `results/`) are written
there and mirrored back (decision T079, [readiness.md](../specs/002-benchmark-baseline/readiness.md)).

```bash
bash scripts/sync-kit.sh in        # from this folder in WSL: copy to ~/bench-kit, install Linux deps
cd ~/bench-kit
sudo bash scripts/setup-isolation.sh   # once, then `wsl --shutdown` from Windows
bash scripts/check-env.sh          # environment and isolation checks
pnpm typecheck && pnpm test        # unit tests (any OS; on Windows, `pnpm install` here first)
pnpm test:e2e                      # end-to-end tests, WSL + Docker (see TESTING.md)
pnpm bench --help
bash scripts/sync-kit.sh out       # after bench commands: outputs back to this folder
```

| Folder | Contents |
| --- | --- |
| `tasks/` | Task contracts and acceptance checks (`_support/` helpers, `SMOKE/` tooling check) |
| `seeds/` | Seed and reference apps as git bundles, plus seed suites |
| `config/` | Pinned agents, prices, ignore list, jscpd and Semgrep rules |
| `harness/` | The `bench` CLI and its tests |
| `scripts/` | Environment setup and checks, seed builds, Semgrep snapshot, kit sync |
| `results/` | Plans, runs with evidence, reports (written in `~/bench-kit`, mirrored here) |
