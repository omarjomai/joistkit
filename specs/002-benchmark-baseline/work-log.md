# Work log: 002 Benchmark and Baseline

Status as of 2026-12-08: **In progress.** The benchmark kit is built and tested, 55 of 81 tasks
are done. Of the 26 remaining, the task-set work (T029, T031–T034, T036, T075–T079) is the agent's;
the rest waits on operator setup and operator decisions. The step-by-step runbook is [readiness.md](readiness.md). Gate G0 is not yet evaluated.

## What exists

| Area | Where | State |
| --- | --- | --- |
| Governance | `.specify/memory/constitution.md` v1.1.0 | Adds a temporary bootstrap evidence rule until `codebase verify` exists (spec 005) |
| Roadmap | `specs/001-v1-roadmap/spec.md` | 002 specified; decision D4 now constrained by the benchmark task domains |
| Spec, plan, design | `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` | Match the implementation (synced 2026-10-16 and 2026-10-18) |
| Benchmark kit | `benchmark/` | `bench` CLI, all commands implemented: validate, freeze, plan, run, correct, edit, check, resume, outage, restart, flag, recheck, review, metrics, report, status |
| Agent isolation | `benchmark/harness/src/isolation.ts`, `benchmark/scripts/setup-isolation.sh` | Implemented; one-time sudo setup not yet run |
| Tests | `benchmark/harness/tests/`, `benchmark/harness/e2e/`, `benchmark/TESTING.md` | 38 unit and 9 end-to-end tests, all passing in WSL |
| Spend cap | `benchmark/harness/src/budget.ts`, `bench budget` | `bench run` refuses baseline attempts without a cap or past it |
| Readiness | `readiness.md`, `intake-template.md` | Runbook from setup to G0; intake for real projects |
| Evidence | `evidence.md` | Complete for the kit (2026-12-08) |
| Task set | `benchmark/tasks/`, `benchmark/reference/`, `benchmark/seeds/` | Contracts T01–T10 accepted. Reference apps R1 (`S1-backoffice`) and R2 (`S2-workflow`) built, with seed bundles. Seed variants for T04–T10 built and verified (T030): `S1-backoffice.bundle` tags T04, T05, T06, T08, T10; `S2-workflow.bundle` tags T07, T09; reference patches for T08–T10. Acceptance checks for T01 and T02, both validated through the harness (again on 2026-12-08 against the new bundles, in the WSL kit copy). R3, seed suites and the checks for T03–T10 not written yet |

## Timeline

| Date | Work |
| --- | --- |
| 2026-10-02 | Constitution v1.0.0 ratified from the two source documents. Roadmap 001 written: 5 phases, 13 child specs, 7 decisions. Spec 002 specified. The owner chose both agents (Claude Code and Codex) and 1 run per task (20 runs), so Phase 0 was re-estimated at 7–10 days. Plan, research (R1–R14), data model, contracts and quickstart written. 62 tasks generated. |
| 2026-10-02 | First analysis: 1 critical, 3 high, 5 medium, 4 low findings. Implementation started: package, pinned configs, frozen Semgrep rules (598), schemas, CLI, workspaces, both agent adapters, common check set, run lifecycle, metrics, review, report, protocol, README; 29 unit tests. |
| 2026-10-15 | Second analysis: the code had fixed several earlier findings, but the documents had drifted from it. |
| 2026-10-16 | Constitution amended to v1.1.0 (bootstrap evidence). Seven findings fixed. **Isolation**: each agent runs as its own Linux user, `bench run` probes before every run, and workspaces are closed after a run. **Domains**: the app #2 domain must differ from the benchmark task domains. **Docs**: tasks, contracts and design documents synced with the code. **Config**: placeholders turned into operator tasks. Duplicate launch code removed. Kit tested in WSL; Semgrep 1.180.0 installed without sudo; pnpm enabled through corepack; WSL memory set to 16 GB. |
| 2026-10-18 | Readiness analysis (findings R1–R5, M2) and fixes. Agent login options defined and checked. Agent-user toolchain checked. Spend cap enforced by `bench budget`. Intake template and readiness runbook written. Phase 0 re-estimated at 9–12.5 remaining engineer-days. FR-014 lists the install step. |
| 2026-10-18 | End-to-end tests added. They found that attribution and rework mishandled Claude Code's fragment edits, which biased the baseline between the agents; fixed with a replay of tool calls over file contents. They also found that the Playwright browser was missing and unchecked; `check-env.sh` now checks for it. |
| 2026-10-19 | Draft intake (`intake.md`) and draft contracts T01–T10 written in another session from the owner record and answers. Validated against the kit: all 10 parse, the split is 3/4/3, the effort mix is 37/30/32 (within ±10), there are 53 acceptance criteria, line endings are LF. Not accepted yet: T070 and T024–T026 stay open until the owner confirms. The 7 add/change tasks are not yet tied to confirmed real changes (intake: TO CONFIRM). Environment unchanged (setup not run). |
| 2026-10-19 | Owner kept the drafts. FR-002 relaxed to real *or representative* tasks, which the report must label. Intake accepted; T070 and T024–T026 done. Next: the reference apps (T027–T029). |
| 2026-10-19 | Reference app R1 (`reference/S1-backoffice`: NestJS, Drizzle with PostgreSQL, Zod, generated OpenAPI client, React with Vite) built: 8 tables with database constraints, API smoke test passed. T01 acceptance checks written (8 tests); `bench validate-task T01` passes through the real harness (fails on the empty start, passes on R1). Seed bundles built reproducibly by `scripts/build-seed.sh`. Bugs fixed: harness umask made non-root app images unreadable; validation kept no logs. T027 done. |
| 2026-10-19 | Reference app R2 (`reference/S2-workflow`, auctions) built on the R1 stack: members set a password from an emailed link; auctions move Draft → Published → Live → Closed; bids are serialized by a row lock and backed by a unique (auction, amount) constraint; outbid and "you won" emails; live auctions close automatically at their end time. API smoke test passed, including concurrent equal bids and the automatic close. T02 acceptance checks written (7 tests, helpers in `tasks/_support/auctions.ts`); a mutated R2 that accepts equal bids fails AC4 and AC5 as intended; `bench validate-task T02` passes through the real harness. T028 done. |
| 2026-12-08 | Status review after 7 weeks without changes: operator setup (T063, T064, T069, T071) still not done; analysis found work tasks.md did not list (T075–T081 added). Owner accepted the default answers to the open check-design questions (see Decisions). T030 started. |
| 2026-12-08 | T030 done. Variants T04 (no invitations), T05 (no activity log), T06 (no activities) and T07 (no automatic close, no end-time bid rule) as patches with fresh migrations and clients; T08–T10 start from the reference (marker files); reference patches for T08 (owner-only delete), T09 (Awaiting payment, Paid, data migration) and T10 (mobile number, Needs update, data migration). Verified: reproducible bundles, harness materialization, static checks per tree, the T01/T02 checks with expected pass/fail per test, API proofs, and upgrade proofs on a kept database for T09 and T10. An independent review mapped every T04–T10 criterion to start-fails / reference-passes (notes below). |

## Decisions recorded

| Decision | Choice | Recorded in |
| --- | --- | --- |
| T03 account labels in Arabic mode (2026-12-08) | The common account labels stay as listed in STACK.md in both languages | T03 contract AC6 |
| T03 skipped count (2026-12-08) | A skip arises only when a selected candidate is hired in another session first; no contract change | research R8 |
| Records saved before a change (2026-12-08) | Two-phase check: `before/` specs on the start state, then the candidate on the same database | research R8, T075 |
| T04 AC4 7-day expiry (2026-12-08) | "Already used" checked; the 7-day expiry checked by the reviewer in the code | research R8 |
| T08 AC2 forced delete (2026-12-08) | Replay the Owner's captured request from the Coordinator's session, with an Owner positive control | research R8, T076 |
| T09 status filter (2026-12-08) | "Status" and "All" added to T09's vocabulary; wording confirmed by the owner | T09 contract |
| Contract wording (2026-12-08) | T03 AC6 and the T09 vocabulary line confirmed by the owner as written | T03, T09 contracts |
| Agent CLI versions (decision 7, 2026-12-08) | Keep the pinned versions (Claude Code 2.1.220, Codex 0.80.0) so results stay comparable | T064 |
| Change-task start states (2026-12-08) | T08, T09, T10 start from the reference itself; marker variant files | research R7, `scripts/build-seed.sh` |
| Baseline agents | Claude Code and Codex, each running all 10 tasks, reported per agent and never pooled | spec FR-011 |
| Runs per task | 1 per agent (20 runs); run-to-run variation not measured, stated as a limitation | spec FR-017 |
| Platform | WSL2 Ubuntu 24.04 with Docker Desktop; harness as the operator | research R1 |
| Isolation | One Linux user per agent through `sudo`; `/mnt/c` and the operator home closed to agents; residual risk: Docker access is root-equivalent | research R2, plan row IV |
| Run mode | Headless, fixed prompt, resumable sessions; standard correction template | research R3, R4 |
| Attribution and rework | Replay of tool calls over file contents, starting from the start state in `final.bundle` | research R5, R6 |
| Evidence before `verify` exists | Manual report of typecheck, tests, Semgrep, jscpd per change | constitution v1.1.0, `evidence.md` |
| App #2 domain (roadmap D4) | Must differ from every benchmark task domain listed in the baseline report | spec FR-006, roadmap |
| Spend control | Spend cap per condition, checked when each attempt starts; never stops a running attempt | research R11, protocol §8 |
| Task origin (FR-002) | T01–T03 from real projects (associations, auctions, recruitment); T04–T10 representative, accepted by the owner 2026-10-19 | spec FR-002, `intake.md` |
| Agent login | **Pending (T069)**: API key or a login stored in the isolated home, per agent | research R2, readiness.md |
| Hours per week (roadmap D7) | **Pending (T071)** | roadmap |

## Findings and fixes

| ID | Finding | Resolution |
| --- | --- | --- |
| C1 | The constitution required `codebase verify` evidence before the tool exists | Constitution v1.1.0 bootstrap evidence rule |
| C2 | No task produced that evidence | T066; `evidence.md` complete |
| H1 | Agents could read the kit and its acceptance checks through `/mnt/c` | Per-agent Linux users, probe before every run, `setup-isolation.sh`; guard tested end to end |
| H2 | Agent version could change silently mid-baseline | Auto-update disabled; reported version checked at every run start |
| H3 | Benchmark tasks were required to avoid an app #2 domain that is not chosen yet | Dependency reversed: D4 avoids the benchmark task domains |
| M1 | Concurrent lanes shared one mail inbox and ports | Per-run Mailpit and port range per lane |
| M4 | A finished run could not be rebuilt for a re-check | `final.bundle` in evidence plus `bench recheck` |
| M5 | Resume, restart-once and the 8-of-10 version rule were not enforced | `bench resume`, a restart limit, a report check |
| T1, D1, D2 | Documents out of sync with the code | Tasks, contracts and design docs updated |
| B1 | Models and prices were empty | Operator task T064 |
| E2E-1 | Fragment edits were misattributed (agent bias) | `metrics/replay.ts` (T068) |
| E2E-2 | Playwright browser missing and unchecked | `check-env.sh` check, T063 updated |
| R1 | No defined way for isolated agents to log in | Login options in research R2; `check-env.sh` login check; T069 |
| R2 | Real-project inputs undefined; reference-app effort unestimated | `intake-template.md`, T070; re-estimate in tasks.md |
| R3 | Agent users' Node, pnpm and Docker not checked | `check-env.sh` checks as each agent user (T073) |
| R4 | No spend estimate or cap | `bench budget` and an enforced cap (T072); estimate method in readiness.md; T074 |
| R5 | Hours (D7) undecided; effort untracked | Effort log below; T071 |
| M2 | FR-014 omitted the install step | FR-014 updated |
| CRLF | 24 files edited on Windows got CRLF line endings; `check-env.sh` failed in WSL | Converted to LF; `line-endings.test.ts` guards it |
| REF-1 | R2 listed every auction with no highest bid: Drizzle leaves columns unqualified in a single-table query, so the correlated subquery compared bids with themselves | Join with `max()` and `group by`; caught by the API smoke test |
| CHK-2 | T07 AC5, T08 AC3 and T08 AC4 already hold on their start states | They can only guard against regressions; each acceptance folder must keep tests that fail on the start state, because `validate-task` judges the folder as a whole |
| CHK-3 | Negative-only assertions are true on a start state that lacks the feature (T04 AC5, T05 AC3 non-owner half, T05 AC4, T06 AC5 negative half, T06 AC6): the catch-all route already shows "Not found" | Each of those checks keeps a positive control or a setup step that needs the feature |
| CHK-4 | Check-writing notes from the T030 review | T05 AC1 edit must change a field (no entry otherwise); exact locators for "Activity" vs "Activities"; T06 "Assign volunteer" is both a select label and a button; T08 AC2 replay must abort or retarget the captured delete; T09 status assertions belong on the detail page or the row (the filter lists "Closed"), and `moveTo` cannot expect "Closed" after a close with bids; T10 `before/` data must use clearly invalid numbers, and `fillVolunteer` fills "Phone" (T076); T07 checks need waits beyond the 60 s default and `localDateTime` rounds to the minute |
| CHK-1 | T02 AC5 (same amount at once) has no bid history in its vocabulary to count accepted bids | Observable: a tie beats nobody, so neither bidder may get an outbid email; an app that accepts both emails the first bidder. Confirmed with a mutated R2 |

## Environment state (WSL, 2026-12-08)

Read-only probes; nothing was installed.

| Item | State |
| --- | --- |
| Ubuntu 24.04.4 LTS on WSL2, 20 cores | Ready |
| Node 24.18.0 (nvm), pnpm 12.8.1 in the kit (corepack, from `packageManager`; 12.11.2 outside it) | Ready for the operator |
| Semgrep 1.180.0 | Ready for the operator (`~/.local/bin/semgrep`) |
| Docker 29.4.1, Compose v5.1.3 | Ready (daemon reachable) |
| rsync 3.2.7 | Ready (used by `scripts/sync-kit.sh`) |
| Memory | 15.6 GiB after `memory=16GB` in `%UserProfile%\.wslconfig` (`check-env.sh` rounds to 16) |
| Kit copy `~/bench-kit` (T079) | **Not created yet**: `bash scripts/sync-kit.sh in` from the Windows kit folder. `~/bench-kit-test` and `~/t031/` are test copies of the completion work |
| Agent users and `/srv/bench-work` | **Missing**: no `bench-claude-code` or `bench-codex` user, no `/srv/bench-work`, no sudoers rule; `sudo bash scripts/setup-isolation.sh` (T063) |
| `/mnt/c` and operator home permissions | **Open**: `/mnt/c` is 777 with no `[automount]` options in `/etc/wsl.conf`, and the operator home is mode 750, until the setup script runs and WSL restarts |
| Playwright Chromium | Chromium 1243 and its headless shell are in `~/.cache/ms-playwright`. **System libraries missing**: `ldd` finds no libnspr4, libnss3, libnssutil3 or libasound2. Copies extracted without sudo into `~/.local/pw-libs` work only through `LD_LIBRARY_PATH`, which the login shell does not set. `check-env.sh` checks only the browser folder; the browser was not launched here. Fix: `sudo pnpm exec playwright install-deps chromium` (T063) |
| Node 24, pnpm and agent CLIs for the agent users | **Missing**: the system Node (`/usr/bin/node`) is 18.19.1, and there is no system-wide pnpm, `claude` or `codex`. The operator's `claude` and `codex` are the Windows npm installs under `/mnt/c`, which agent users cannot run (T063) |
| Agent login | **Missing** (T069) |
| Pinned models and prices | **Missing** (T064): `model` is empty in both `config/agents/*.json`, and `config/prices.json` lists no model. CLI versions stay pinned (Claude Code 2.1.220, Codex 0.80.0, owner decision 7) |

## Effort log

Hours you spend on Codebase (task T071, roadmap D7). Add a row per working session, and compare
with the estimate in tasks.md (Time budget) after T027.

| Date | Hours | Task group | Notes |
| --- | --- | --- | --- |
| | | | |

## Resume note (spec 002 completion, started 2026-12-08)

The owner asked to finish every non-operator task of spec 002 in task order (T031, T075, T076, T077,
T029, T032, T033, T034, then the rest and Polish). If this work stops, resume from here:

- Stage 1 (done): T075 + T077 + Mailpit pin (harness), T076 helpers, T078 node/postgres digests
  and bundle rebuild, T029 R3 app. Digests resolved 2026-12-08: node:24-alpine@sha256:c20202e3…a54,
  postgres:17-alpine@sha256:cc4e2396…4c0, axllent/mailpit:v1.27.0@sha256:fb84cfb1…b6d.
- Stage 2 (done): seed suites (T031), T03 checks (T032), T04–T07 checks (T033), T08–T10 checks with
  `before/` specs (T034), T080, review notes; each spec proven per test on its start state and reference
  in a test lane. T079 and T081 done by a separate agent.
- Stage 3 (done): harness fixes (no stray BEFORE_STATE_FILE, `--rmi local` teardown, recheck guard,
  one dialog handler per page, `tar -xmf`), reference-app review fixes in R3/S1/S2 and the three bundles
  rebuilt (S1 8bc561c8…, S2 686becaa…, R3 57fcf3a7…), four read-only reviews of every check.
- Stage 4 (running): helpers + STACK.md accessibility sentence + per-run Playwright output folder,
  then four spec fixers apply the reviews and re-prove each test on its start state and reference.
- Then: apply review findings, run `validate-task` T01–T10 once in `~/bench-kit` (scratch script
  `validate-all.sh`), unit + e2e + jscpd + Semgrep evidence, clean up Docker leftovers.
- Test lanes for parallel work: scratch script `lane.sh` (ports 45000+10N, Docker names `t031-l*`);
  remove every `t031-*` container, image and volume at the end.

## Remaining work

The full sequence with commands is in [readiness.md](readiness.md). Every `bench` command runs in
the WSL copy `~/bench-kit` after `bash scripts/sync-kit.sh in`, and `sync-kit.sh out` brings the
outputs back (readiness.md, "Where `bench` runs"). The remaining task-set work (T029, T031–T034,
T076, T079, T081 and the validation half of T036) is being finished by the agent (resume note
above). The operator's steps, in order:

1. **T063, environment** (readiness A1, A2, A5). Run `setup-isolation.sh` and restart WSL; install
   Node 24, pnpm and both pinned agent CLIs system-wide, and the Chromium system libraries; then run
   `check-env.sh` in `~/bench-kit` until it prints `Environment OK`.
2. **T064, models and prices** (A3). Pin `model` in both `config/agents/*.json` and fill
   `config/prices.json`, in the Windows tree. The CLI versions stay as pinned (owner decision 7).
3. **T069, agent login** (A4, decision 1). An API key or a stored login per agent; record the
   choice under Decisions.
4. **T021, smoke runs** (C1). SMOKE with both real agents; fix flags or normalizers in the Windows
   tree if needed.
5. **T048, lifecycle check on SMOKE** (C1).
6. **T074, spend cap** (C2, decision 2), from the smoke-run costs.
7. **Freeze** (C3, the freeze half of T036). `validate-task --all` again (the model pins and any
   smoke fix change `config/`), then `freeze` and `verify-set`. Needs the models pinned and priced.
8. **T080** (fixing a check after the freeze) is being done by the agent; it must land before T052.
9. **T052–T056, baseline** (C4–C6). Plan, the two lanes with reviews, metrics, report, and G0 in
   the roadmap.
10. **T062.** Final quickstart validation.

**T071, ongoing.** Decide roadmap D7 (hours per week) before the baseline runs, and log hours in
the effort log above.
