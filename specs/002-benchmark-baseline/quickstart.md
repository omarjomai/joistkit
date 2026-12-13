# Quickstart: Validate the Benchmark Kit and Record the Baseline

Commands run inside WSL2 Ubuntu in the kit copy `~/bench-kit` (decision T079, see
[readiness.md](readiness.md), "Where `bench` runs"). The Windows tree
`<repo>/benchmark` is the source of record for
inputs: edit them there, then run `bash scripts/sync-kit.sh in`, which copies the tree to
`~/bench-kit` and installs the Linux dependencies (the first time, run it from the Windows kit
folder). After commands that write outputs, `bash scripts/sync-kit.sh out` mirrors
`validation.json`, `manifest.json` and `results/` back. Command details:
[contracts/bench-cli.md](contracts/bench-cli.md).

## Prerequisites

- WSL2 Ubuntu 24.04, Docker Desktop with WSL integration, ≥ 16 GB RAM, ≥ 8 cores (two lanes).
- Node.js 24 LTS and pnpm inside WSL; Semgrep CE (pinned) via pipx.
- Claude Code and Codex CLI installed system-wide (runnable by the agent users) at the versions
  pinned in `benchmark/config/agents/`, with `model` pinned and `config/prices.json` filled.
- Model API keys exported in the operator's shell (never written to files).
- Agent isolation set up once: `sudo bash scripts/setup-isolation.sh`, then
  `wsl --shutdown` from Windows and reopen WSL. This creates the agent users and their work roots
  under `/srv/bench-work`, restricts `/mnt/c` and the operator home (which holds the kit copy) to
  the operator, and adds the sudoers rule.
- `bash scripts/check-env.sh`, run in `~/bench-kit`, prints `Environment OK`. `bench run` repeats
  its isolation probes before every run and refuses to start if one fails.

## 1. Kit self-test

```bash
cd ~/bench-kit && pnpm typecheck && pnpm test && pnpm test:e2e
```

Expected: the unit tests pass on fixtures (attribution, rework, time with outages, cost,
duplication and security deltas). The end-to-end tests pass in WSL: a full SMOKE run with a
stand-in agent, and the isolation guard refusing to start. Details: `benchmark/TESTING.md`.

## 2. Smoke run per agent (before freezing)

```bash
pnpm bench run --agent claude-code --task SMOKE --condition smoke
```

Repeat for `codex`. Expected: workspace created under `/srv/bench-work/<agent>/runs/`, agent runs headless,
`events.jsonl` has `run.started` → `agent.exited` → `check.finished`, normalized transcript is
non-empty, and `bench metrics` produces all 9 metrics. Confirms R3 flags and R5 normalizers for
the pinned versions. Fix any flag or adapter in the Windows tree, then `sync-kit.sh in`.

## 3. Validate and freeze the task set

```bash
pnpm bench validate-task --all   # again after any change to tasks/, seeds/ or config/
pnpm bench freeze
pnpm bench verify-set
bash scripts/sync-kit.sh out
```

Expected: each task fails on its start state and passes on its reference; seeds pass their seed
suites; freeze reports 3/4/3 categories and an effort mix within ±10 of 40/30/30; `verify-set`
exits 0. (SC-001, SC-004)

## 4. Plan and run the baseline

```bash
pnpm bench plan --condition baseline
pnpm bench budget --condition baseline --usd <amount> --note "<basis from smoke costs>"
pnpm bench run --agent claude-code --condition baseline   # lane 1, repeat until done
pnpm bench run --agent codex --condition baseline         # lane 2, in a second terminal
pnpm bench status
bash scripts/sync-kit.sh out                              # after each session
```

On a failed check: `pnpm bench correct <runId>` (standard template). For outages:
`pnpm bench outage start|end <runId> --reason "<text>"`. After each completed or timed-out run:
`pnpm bench review start <runId>` … `pnpm bench review finish <runId> --issues issues.json`.

Expected: 20 runs reach `completed` or `timed-out`; none left `running`. (SC-002)

## 5. Reproducibility check

```bash
pnpm bench metrics <any runId> --json > a.json
pnpm bench metrics <same runId> --json > b.json
diff a.json b.json
```

Expected: no difference. (SC-003)

## 6. Report and gate

```bash
pnpm bench report --condition baseline
bash scripts/sync-kit.sh out
```

Expected: `results/baseline/report.md` shows per-agent tables (never pooled), per-category
medians, limitations, and every G0 criterion marked met with an evidence link. Record the G0
result in the Gate Log of `specs/001-v1-roadmap/spec.md`. (SC-006)
