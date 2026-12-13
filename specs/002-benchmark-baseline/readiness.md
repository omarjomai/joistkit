# Real-world readiness: running the benchmark on your projects

This runbook takes the benchmark kit from "built and tested" to the recorded baseline (gate G0),
using tasks drawn from your real delivery work. It covers what only you can do, in order, with the
three decisions you must make along the way.

The kit measures plain Claude Code and Codex. It is not Codebase itself: Codebase work (spec 003
onward) starts only after G0 is recorded.

## Decisions to make

| # | Decision | Options | When | Recorded in |
| --- | --- | --- | --- | --- |
| 1 | How each agent logs in (task T069) | **API key**: exact spend, billed per token. **Login** (subscription): no per-token bill, but rate limits can pause long runs | Before the smoke runs | `work-log.md`, Decisions |
| 2 | Spend cap for the baseline (task T074) | Estimated from the smoke-run costs (step C2) | Before the baseline runs | `bench budget` history |
| 3 | Hours per week for Codebase (roadmap D7, task T071) | Turns engineer-days into calendar dates | Before the baseline runs | Roadmap Decision Register |
| 4 | Where `bench` runs (task T079) | **Decided 2026-12-08** (you can still change it): in a WSL copy of the kit, synced from the Windows tree | Before the freeze | "Where `bench` runs", below |

## Where `bench` runs (decided 2026-12-08, task T079)

- **Inputs live in the Windows tree.** `<repo>\benchmark`
  (`<repo>/benchmark` in WSL) is the source of
  record for every input: tasks, seeds, config, harness and docs. Edit inputs only there, including
  the model pins and prices, any agent config or adapter fix after the smoke runs, and test
  fixtures. Scripts that produce inputs (`build-seed.sh`, `snapshot-semgrep-rules.sh`) run there too.
- **Commands run in the WSL copy `~/bench-kit`.** Every `bench` command, `check-env.sh` and the
  tests. Reason: the Linux `node_modules` cannot live in the Windows tree, which holds Windows
  binaries, and builds over `/mnt/c` are slow.
- **Outputs are written only in the copy.** `validation.json`, `manifest.json` and `results/` are
  created in `~/bench-kit` and mirrored back to the Windows tree for the record.
- **Sync.** `bash scripts/sync-kit.sh in` copies the Windows tree into `~/bench-kit`, deletes what
  the tree no longer has (outputs and `node_modules` are kept), and runs
  `pnpm install --frozen-lockfile` when `node_modules` is missing or the lockfile changed. An input
  edited in the copy is overwritten at the next `in`. `bash scripts/sync-kit.sh out` copies
  `validation.json`, `manifest.json` and `results/` back, and deletes nothing. Run `in` after you
  change an input, and `out` after `validate-task`, `freeze`, `budget`, `plan`, `run` (and the
  commands on a run: `correct`, `review`, `metrics`, ...) and `report`.
- **Lost copy.** `in` never brings outputs back. If `~/bench-kit` is lost after the freeze, run `in`,
  then restore the outputs from the Windows tree before any other command:
  `rsync -rt <Windows kit>/validation.json <Windows kit>/manifest.json ~/bench-kit/` and
  `rsync -rt <Windows kit>/results/ ~/bench-kit/results/`.
- **Isolation.** The copy lives in your home, which `setup-isolation.sh` closes to the agent users
  (mode 700). `bench run` and `check-env.sh` probe, as each agent user, the kit they run from, your
  home and `/mnt/c`, so the copy is covered by the same probes as the Windows tree.

## A. Environment (about half a day, tasks T063, T064, T069)

All commands run inside WSL as your normal user. The first time, create the kit copy from the
Windows kit folder, then work in the copy:

```bash
cd <repo>/benchmark
bash scripts/sync-kit.sh in
cd ~/bench-kit
```

1. **Isolation.** Run `sudo bash scripts/setup-isolation.sh`, then `wsl --shutdown` from Windows,
   and reopen WSL. This creates the users `bench-claude-code` and `bench-codex` and their work roots
   under `/srv/bench-work`, restricts `/mnt/c` and your home to you, and adds the sudoers rule.
2. **Toolchain for the agent users.** Your nvm Node and the Windows npm installs are not visible to
   them, so install system-wide:
   - Node.js 24, for example from the NodeSource apt repository (the Ubuntu `/usr/bin/node` is
     18), then `sudo corepack enable pnpm`.
   - The pinned agent CLIs: `sudo npm install -g @anthropic-ai/claude-code@2.1.220 @openai/codex@0.80.0`
     (versions from `config/agents/*.json`).
   - The Playwright browser, in `~/bench-kit`: `sudo pnpm exec playwright install-deps chromium`
     and `pnpm exec playwright install chromium`.
3. **Pin models and prices (T064).** In the Windows tree, set `model` in
   `config/agents/claude-code.json` and `config/agents/codex.json`. Fill `config/prices.json` with
   the four per-million-token prices of each pinned model, and the `source` and `date` you took
   them from. Then `bash scripts/sync-kit.sh in`.
4. **Agent login (T069, decision 1).** Choose one per agent:
   - API key: `export ANTHROPIC_API_KEY=…` and `export OPENAI_API_KEY=…` in the shell you run
     `bench` from. Never put keys in a file.
   - Login, stored in the agent's isolated home:
     - Claude Code: `sudo -u bench-claude-code -H env CLAUDE_CONFIG_DIR=/srv/bench-work/claude-code/home claude`,
       complete the login, then exit.
     - Codex: `sudo -u bench-codex -H env CODEX_HOME=/srv/bench-work/codex/home codex login`.
5. **Check.** In `~/bench-kit`, run `bash scripts/check-env.sh` until it prints `Environment OK`.
   It checks, as each agent user: the pinned CLI version, Node 24, pnpm, Docker, a login, and that
   the kit copy, `/mnt/c`, your home and the other agent's work are unreachable.

## B. Task set from your real work (tasks T070, T024–T036)

1. **Intake (T070).** Copy `intake-template.md` to `intake.md` and describe 3–4 projects you
   delivered, one section each, about 15 minutes per project. No client names, people, real data
   or credentials (FR-002), and no team task manager domain (FR-006).
2. **Contracts (T024–T026).** From the intake, the 10 contracts are drafted to fit the slots in
   spec FR-007 and the 40/30/30 effort mix. You confirm them: they must read like real work you
   would be asked to do.
3. **Reference apps (T027–T029).** Three complete apps (one per create-app task) built to
   `stack-profile.md`, with agent help (this is allowed and not measured). This is the largest
   item: 1–1.5 days each.
4. **Seeds and checks (T030–T034).** Starting apps for the 7 add/change tasks, derived by removing
   the feature under test; seed suites; Playwright acceptance checks for every criterion.
5. **Validate (T036, first half).** `pnpm bench validate-task --all`, then
   `bash scripts/sync-kit.sh out`. Every task must fail on its start state and pass on its
   reference. The freeze waits for the smoke runs (step C3).

## C. Smoke runs, freeze and the baseline (tasks T021, T048, T074, T036, T052–T056)

1. **Smoke runs (T021, T048).**
   `pnpm bench run --agent claude-code --task SMOKE --condition smoke`, then the same for `codex`.
   These are the first runs with real agents. They confirm the headless flags and transcript
   formats (research R3, R5); if a format differs, fix the adapter or `config/agents/*.json` in the
   Windows tree, run `sync-kit.sh in`, and repeat. Run `sync-kit.sh out` to keep the smoke results.
2. **Estimate spend (T074, decision 2).** `pnpm bench budget --condition smoke` shows what the smoke
   runs cost. Per agent, the time boxes add up to 2,520 minutes (3 × 480 + 4 × 180 + 3 × 120).
   - Worst case: smoke cost per agent-minute × 2,520 × 2 agents.
   - Long tasks cost more per minute than SMOKE, because context grows. Check `bench budget` again
     after each agent's first create-app run, and adjust.
   - Then set the cap:
     `pnpm bench budget --condition baseline --usd <amount> --note "<basis>"`.
3. **Freeze (T036, second half).** The freeze comes after the smoke runs because they can change
   the agent configs in `config/`, which the manifest fingerprints. Validation records a
   fingerprint of `tasks/`, `seeds/` and `config/`, and `freeze` refuses a validation older than
   the latest change, so first run `pnpm bench validate-task --all` again if any of them changed
   since the last full validation (the model pins of step A3 and any smoke-run fix do). Then `pnpm bench freeze`,
   `pnpm bench verify-set` and `bash scripts/sync-kit.sh out`. `freeze` needs the models pinned
   and priced (step A3). After this, any change to tasks, seeds or config needs a new manifest
   version.
4. **Plan (T052).** `pnpm bench plan --condition baseline`, which records a random order per agent.
5. **Run the two lanes (T053, T054).** One terminal per agent, each repeating
   `pnpm bench run --agent <agent> --condition baseline`. Follow `protocol.md`, section 6, for
   corrections, outages and restarts. Review each finished run with `pnpm bench review start|finish`.
   Run `sync-kit.sh out` after each session.
6. **Report and gate (T055, T056).** Run `pnpm bench metrics <runId>` for every run, then
   `pnpm bench report --condition baseline` and `sync-kit.sh out`, and record G0 in the roadmap
   Gate Log.

## Effort

Re-estimate of 2026-12-08: the remaining operator work is 3.5–4.5 engineer-days. Environment and
smoke runs (sections A and C1, T063, T064, T069, T021, T048) take 0.5–1 day; the spend cap, the
baseline runs, reviews, report and G0 (C2–C6, T074, T052–T056, T062) take 3–3.5 days. The task-set
work of section B is being finished by the agent and is not operator effort. No hours are logged
yet, so they cannot be compared with the 2026-10-18 estimate (tasks.md, Time budget). Log your
hours in `work-log.md` (Effort log, T071).
