---

description: "Task list for 002 Benchmark and Baseline"
---

# Tasks: Benchmark and Baseline

**Input**: Design documents from `specs/002-benchmark-baseline/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included for the harness metric, manifest, and report logic, because SC-003
(reproducible metrics) and constitution Principle V require proof on fixtures. Acceptance checks
for benchmark tasks are the product of US1, not tests of the harness.

**Organization**: Tasks are grouped by user story. All paths are relative to the repository root.
Everything runs inside WSL2 Ubuntu (research R1).

**Operator input**: Tasks marked "operator supplies" need material only the project owner has
(real delivery work to derive tasks from, API keys, review judgement). An agent can draft the
files, but the owner must provide or confirm the content.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story from spec.md (US1–US4)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the standalone `benchmark/` package and pin every tool.

- [X] T001 Create the folder layout from plan.md: `benchmark/config/agents/`, `benchmark/tasks/`, `benchmark/seeds/`, `benchmark/scripts/`, `benchmark/harness/src/agents/`, `benchmark/harness/src/metrics/`, `benchmark/harness/tests/fixtures/`, `benchmark/results/baseline/`
- [X] T002 Create `benchmark/package.json` (`"type": "module"`, `engines.node` ">=24", exact-pinned `zod`, `typescript`, `vitest`, `@playwright/test`, `jscpd`; scripts `bench` = `node harness/src/cli.ts`, `typecheck` = `tsc --noEmit`, `test` = `vitest run`)
- [X] T003 [P] Create `benchmark/tsconfig.json` with `strict`, `erasableSyntaxOnly`, `noEmit`, `allowImportingTsExtensions`, `module`/`moduleResolution` `nodenext`, including `harness/` and `tasks/`
- [X] T004 [P] Create `benchmark/scripts/check-env.sh` that verifies Node 24, pnpm, Docker, Semgrep, ≥ 16 GB RAM, that each agent user runs its pinned CLI version, and the isolation probes (agent users cannot read the kit, `/mnt/c`, the operator home or the other agent's work root) (research R1, R2); prints a pass/fail line per item
- [X] T005 [P] Create `benchmark/config/agents/claude-code.json` and `benchmark/config/agents/codex.json` (agent, isolated Linux `user`, pinned version, model, headless launch args, resume args, config-home env var, auto-update disabled, network/sandbox settings, secret env var names) per research R2–R3 and data-model AgentConfig
- [X] T006 [P] Create `benchmark/config/prices.json` (per-model USD prices for input, output, cache read, cache write tokens, with source and date) per research R11
- [X] T007 [P] Create `benchmark/config/ignore.json` (lockfiles, `node_modules`, build output, binaries, generated reports) and `benchmark/config/jscpd.json` (min 50 tokens, min 5 lines, reporters json, ignore list from `ignore.json`) per research R5, R10
- [X] T008 [P] Create `benchmark/scripts/snapshot-semgrep-rules.sh` that exports the JavaScript, TypeScript, React, Node.js, OWASP Top 10 and secrets registry packs into `benchmark/config/semgrep-rules.yml`, then run it once (research R10)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Schemas, CLI, workspaces, agent adapters, and the common check set. Every story needs these.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T009 Implement all Zod schemas in `benchmark/harness/src/schemas.ts` (TaskContract front matter, TaskSetManifest, SeedSnapshot, AgentConfig, RunPlan, RunEvent, ToolCall, usage entry, RunRecord, MetricValues, Review, Report) exactly as in `specs/002-benchmark-baseline/data-model.md` and `contracts/run-record.md`; `condition` enum is `smoke | baseline | codebase`
- [X] T010 Implement command dispatch in `benchmark/harness/src/cli.ts` with `node:util` `parseArgs`: global `--json`, stdout for results, stderr for logs, exit codes 0/1/2/3 as in `contracts/bench-cli.md`; unknown command → exit 2
- [X] T011 [P] Implement `benchmark/harness/src/workspace.ts`: create `/srv/bench-work/<agent>/runs/<runId>/` shared with the agent's group, `git init --shared=group`, materialize the start state (empty, or the tree of a seed bundle at its variant tag, without git history), write `TASK.md` (contract with `reference` and `effortMix` removed) and `STACK.md` (copy of `benchmark/stack-profile.md`), commit as start, return `startCommit`
- [X] T012 [P] Implement `benchmark/harness/src/events.ts`: append-only, schema-validated `events.jsonl` writer/reader and `deriveState(events)` implementing the run state machine in data-model.md (planned, running, done-reported, checking, failed-check, completed, timed-out, restarted, invalid)
- [X] T013 [P] Implement `benchmark/harness/src/redact.ts`: replace values of the secret env vars named in agent configs with `[REDACTED]`; throw if an API-key-shaped token remains (research R13)
- [X] T014 [P] Create `benchmark/stack-profile.md` from `specs/002-benchmark-baseline/contracts/app-runtime-contract.md` (stack, required scripts, runtime env vars, health URL, UI vocabulary rule, forbidden dependencies); this is the only briefing agents receive besides `TASK.md`
- [X] T015 [P] Create `benchmark/playwright.config.ts` (baseURL from `APP_BASE_URL`, one worker, traces on failure) and acceptance helpers in `benchmark/tasks/_support/app.ts` (sign up, sign in, Mailpit inbox read via HTTP API, capture-URL-then-open-as-other-user helper for cross-tenant checks) per research R8
- [X] T016 Implement `benchmark/harness/src/checks.ts`: the 5-step common check set from `contracts/bench-cli.md` in a workspace (frozen install, `pnpm typecheck`, `pnpm test`, acceptance with a fresh `docker compose -p <runId>` stack in the agent lane's own port range, a per-run Mailpit container, health wait on `/health`, Playwright run of the task's `acceptance/` folder, Semgrep new-high-finding gate vs start commit); write each step log to `evidence/checks/<n>-<step>.log`; return `{ passed, results[] }`
- [X] T017 [P] Implement `benchmark/harness/src/agents/claude-code.ts`: `launch(workspace, prompt)`, `resume(sessionId, message)`, and `normalize(rawStream) → { toolCalls: ToolCall[], usage[] }` mapping Write/Edit/MultiEdit/Bash tool uses to `write|edit|shell` with `inputText`, `removedText`, `addedText` (research R3, R5)
- [X] T018 [P] Implement `benchmark/harness/src/agents/codex.ts` with the same interface, mapping `apply_patch` to `patch` (split into removed/added text) and shell calls to `shell`, and token-count events to usage (research R3, R5)
- [X] T019 Implement `bench run` in `benchmark/harness/src/run.ts`: refuse unless `bench verify-set` passes (skipped for condition `smoke`), the agent user passes the isolation probes, and the agent CLI reports its pinned version; create workspace, log `run.started`, launch agent with the fixed prompt from research R3, kill at the task time box and log `timebox.exceeded`, log `agent.exited`, run the common check set, save redacted raw and normalized transcripts to `benchmark/results/<condition>/<agent>/<taskId>/evidence/`; record `concurrent` flag when the other agent's lane has a running run
- [X] T020 Create the smoke task `benchmark/tasks/SMOKE/contract.md` (app shows a page titled "Hello benchmark" and `/health` returns 200, time box 30 min) and `benchmark/tasks/SMOKE/acceptance/smoke.spec.ts`; SMOKE is excluded from task-set counts
- [X] T065 Implement agent isolation in `benchmark/harness/src/isolation.ts`: run agents as their own Linux user through `sudo -n -u <user> --preserve-env=<names>` with umask 002, probe before every run that the agent user cannot read the kit, `/mnt/c`, the operator home or the other agent's work root, close each workspace to the agent after it ends; one-time setup in `benchmark/scripts/setup-isolation.sh` (analysis H1, research R2)
- [ ] T063 Operator: in WSL run `sudo bash benchmark/scripts/setup-isolation.sh`, restart WSL (`wsl --shutdown`), install Node 24, pnpm, Semgrep and both agent CLIs so the agent users can run them, create the WSL kit copy with `bash scripts/sync-kit.sh in` (readiness.md, T079), install the Playwright browser (`sudo pnpm exec playwright install-deps chromium && pnpm exec playwright install chromium` in `~/bench-kit`), then `bash scripts/check-env.sh` in `~/bench-kit` passes except the model checks — must finish before T021
- [ ] T064 Operator: pin `model` in `benchmark/config/agents/claude-code.json` and `benchmark/config/agents/codex.json`, and fill `benchmark/config/prices.json` (per-model input, output, cache read, cache write prices, with `source` and `date`, replacing the TODO); confirm or re-pin the CLI `version` in both files before T063 installs them (pinned 2026-10-18) — must finish before T021 (analysis B1). Owner decision 7 (2026-12-08): keep the pinned CLI versions (Claude Code 2.1.220, Codex 0.80.0) so results stay comparable; only `model` and `prices.json` remain
- [ ] T069 Operator: choose how each agent logs in — an API key exported in the operator's shell (exact API spend) or a one-time login stored in the agent's isolated home (`specs/002-benchmark-baseline/readiness.md` step A4) — set it up for both agents, and confirm the `login` lines of `bash benchmark/scripts/check-env.sh` pass; record the choice in `specs/002-benchmark-baseline/work-log.md` — must finish before T021 (analysis R1)
- [X] T073 Extend `benchmark/scripts/check-env.sh` to check, as each agent user, Node.js ≥ 24, pnpm, Docker access and a login (API key or stored credentials) (analysis R1, R3)
- [ ] T021 Run `pnpm bench run --agent claude-code --task SMOKE --condition smoke` and the same for `codex`; fix launch args in `benchmark/config/agents/*.json` and the normalizers until both produce non-empty normalized transcripts and a passing check; copy trimmed transcripts into `benchmark/harness/tests/fixtures/claude-code/` and `benchmark/harness/tests/fixtures/codex/`; note confirmed flags in `benchmark/results/smoke/NOTES.md`

**Checkpoint**: Both agents run headless in isolated workspaces and the common check set works end to end.

---

## Phase 3: User Story 1 - Freeze a fair, realistic task set (Priority: P1) 🎯 MVP

**Goal**: 10 sanitized task contracts with validated black-box acceptance checks, seeds, and references, frozen with fingerprints.

**Independent Test**: `pnpm bench validate-task --all` shows every task failing on its start state and passing on its reference; `pnpm bench freeze` accepts the 3/4/3 split and 40/30/30 ± 10 mix; editing any contract makes `pnpm bench verify-set` fail.

### Tests for User Story 1

- [X] T022 [P] [US1] Write `benchmark/harness/tests/manifest.test.ts`: freeze rejects a 4/3/3 split, rejects a mix outside ±10 of 40/30/30, rejects an unvalidated task; `verify-set` detects a one-byte change in a contract, a check, a seed, and a config file

### Implementation for User Story 1

- [X] T023 [P] [US1] Write `benchmark/review-checklist.md` with the six fixed categories (correctness, security, permissions-and-tenancy, duplication, consistency, maintainability), what to look for in each, and severities high/medium/low (FR-019)
- [X] T070 [US1] Operator: fill `specs/002-benchmark-baseline/intake.md` from `specs/002-benchmark-baseline/intake-template.md` for 3–4 real delivered projects (sanitized per FR-002, domains per FR-006) — input for T024–T026 (analysis R2)
- [X] T024 [P] [US1] Write `benchmark/tasks/T01/contract.md`, `T02/contract.md`, `T03/contract.md` (create-app slots from spec FR-007) in the format of `contracts/task-contract.md`, time box 480 — operator supplies the real projects to derive from; sanitize per FR-002; set `domain` in each contract; do not use the team-task-manager domain (FR-006)
- [X] T025 [P] [US1] Write `benchmark/tasks/T04/`–`T07/contract.md` (add-feature slots, time box 180, starts `S1@T04`, `S1@T05`, `S1@T06`, `S2@T07`; set `domain`, not team task manager per FR-006) — operator supplies source material
- [X] T026 [P] [US1] Write `benchmark/tasks/T08/`–`T10/contract.md` (change-feature slots, time box 120, starts `S1@T08`, `S2@T09`, `S1@T10`; set `domain`, not team task manager per FR-006) — operator supplies source material
- [X] T027 [US1] Build reference app R1 for T01 (any method, unmeasured) following `benchmark/stack-profile.md`, and store it as `benchmark/seeds/S1-backoffice.bundle` with tag `reference`
- [X] T028 [P] [US1] Build reference app R2 for T02 and store it as `benchmark/seeds/S2-workflow.bundle` with tag `reference`
- [X] T029 [P] [US1] Build reference app R3 for T03 and store it as `benchmark/seeds/R3-catalog.bundle` with tag `reference`
- [X] T030 [US1] Derive seed variants as patches in `benchmark/reference/<seed>.variants/`: T04 (no invitations), T05 (no activity log), T06 (no activities), T07 (no automatic close, no "Closed automatically", no end-time bid rule), each with a freshly generated migration and API client; T08, T09, T10 start from the reference itself (marker file, `scripts/build-seed.sh` tags the reference commit); write the change-task reference patches `benchmark/tasks/T08/reference.patch`, `benchmark/tasks/T09/reference.patch`, `benchmark/tasks/T10/reference.patch` with their data migrations; rebuild both bundles (research R7)
- [X] T031 [P] [US1] Write seed suites `benchmark/seeds/S1-backoffice.suite/*.spec.ts` and `benchmark/seeds/S2-workflow.suite/*.spec.ts` covering the behavior every variant must keep
- [X] T032 [P] [US1] Write acceptance checks `benchmark/tasks/T01/acceptance/*.spec.ts`, `T02/acceptance/`, `T03/acceptance/` (T03 includes Arabic RTL checks: `dir="rtl"` and Arabic labels) with one or more tests per criterion, titles prefixed by criterion ID, using only the helpers in `benchmark/tasks/_support/` and UI vocabulary
- [X] T033 [P] [US1] Write acceptance checks `benchmark/tasks/T04/`–`T07/acceptance/*.spec.ts` (invitation email via Mailpit, owner-only audit view, cross-tenant URL check for the new entity, job result visible to the user); T04 AC4 checks the "already used" half, and the 7-day expiry goes into the T04 review notes for the reviewer to check in the code (research R8)
- [X] T034 [P] [US1] Write acceptance checks `benchmark/tasks/T08/`–`T10/acceptance/*.spec.ts` (role gains/loses action in UI and is refused when forced via captured URL; new state and transition including pre-existing records; new field validation in forms and lists)
- [X] T075 [US1] Add a two-phase check for records saved before a change: specs in `benchmark/tasks/<id>/before/` run on the start state, then the candidate is built on the same compose project and database volume (no `-v`) and the acceptance specs run; `validate-task` requires the before step to pass on the start state; harness tests; document in research R8, `contracts/bench-cli.md`, `contracts/task-contract.md`, `data-model.md`, and one line in `benchmark/stack-profile.md` (existing data must survive `docker compose up -d --build` of a new version). Used by T09 AC3 and T10 AC3 — before T034 (owner decision, 2026-12-08)
- [X] T076 [US1] Acceptance helpers: optional label parameters and a sign-out helper in `tasks/_support/app.ts`; `tasks/_support/catalog.ts` for T03; a phone-label parameter in `fillVolunteer` (T10 renames the field "Mobile number"); move T02's `house()` and `liveAuction()` into `tasks/_support/auctions.ts`; a request-replay helper for T08 AC2 with an Owner positive control (research R8); update the "only app.ts" rule in `contracts/task-contract.md` and T032 — before T032 (T03) and T034
- [X] T077 [US1] Harness tests for `runAcceptance` and `validateTask` (fails on start, passes on reference, seed suite, missing suite, reference patch applied) and for `freeze` refusing an unvalidated task — before T036
- [X] T078 [US1] Pin the seeds' base images (`node:24-alpine`, `postgres:17-alpine`) by digest in the reference apps and move the Mailpit image pin into a fingerprinted file; rebuild the bundles — before T036
- [ ] T079 [US1] Decide which kit copy is authoritative for `validate-task`, `freeze`, `plan` and results (the Windows tree through `/mnt/c`, or a WSL copy synced back), record it in `readiness.md`, and re-validate T01 and T02 there — before T036
- [X] T035 [US1] Implement `benchmark/harness/src/manifest.ts` with `validateTask` (acceptance fails on start state, passes on reference, seed suite passes; uses `checks.ts` acceptance step only), `freeze` (FR-001 3/4/3, FR-005 mix, all validated, sha256 per file over `tasks/`, `seeds/`, `config/`, `stack-profile.md`, `review-checklist.md`, overall fingerprint, semver bump) and `verifySet`; wire `validate-task`, `freeze`, `verify-set` in `benchmark/harness/src/cli.ts`
- [ ] T036 [US1] Run `pnpm bench validate-task --all`, fix contracts/checks/seeds until all pass, then `pnpm bench freeze` and `pnpm bench verify-set` to produce `benchmark/manifest.json` (SC-001, SC-004)

**Checkpoint**: Task set version 1.0.0 frozen; any later change is detectable.

---

## Phase 4: User Story 2 - Measure every run the same way (Priority: P1)

**Goal**: Every run lifecycle event is recorded by the tool, and all 9 metrics are recomputed deterministically from evidence alone.

**Independent Test**: On the SMOKE task, force a failed check, send a correction, pass, review, then run `pnpm bench metrics <runId> --json` twice: both outputs are identical and contain all 9 metrics; a run past its time box is recorded as timed-out with time = time box.

### Tests for User Story 2

- [X] T037 [P] [US2] Write `benchmark/harness/tests/metrics.test.ts` on fixtures in `benchmark/harness/tests/fixtures/`: time excludes outage intervals and caps at time box; first-pass false when first check after first `agent.exited` fails; corrections count `correction.sent` + `edit.recorded` after first done; attribution counts heredoc-written lines as agent-written and generator output as generated, ignores trivial and ignored-path lines; rework counts agent-written lines later removed but not seed lines; duplication and security use final minus start per 1,000 changed lines; cost multiplies usage by `prices.json`; computing twice gives byte-identical JSON

### Implementation for User Story 2

- [X] T038 [P] [US2] Implement `benchmark/harness/src/metrics/events-metrics.ts`: `timeToWorkingMinutes`, `firstPassSuccess`, `humanCorrections`, `flags` from events (data-model MetricValues)
- [X] T039 [P] [US2] Implement `benchmark/harness/src/metrics/attribution.ts`: changed lines from `evidence/final.diff` with `config/ignore.json` and trivial-line filter, agent-written share via normalized tool-call inputs (research R5)
- [X] T040 [P] [US2] Implement `benchmark/harness/src/metrics/rework.ts` from the ordered normalized transcript and start-state text (research R6)
- [X] T041 [P] [US2] Implement `benchmark/harness/src/metrics/quality.ts`: duplicated blocks from `jscpd-start.json`/`jscpd-final.json`, high/medium findings from `semgrep-start.json`/`semgrep-final.json` matched by rule id, file, and normalized line text (research R10)
- [X] T042 [P] [US2] Implement `benchmark/harness/src/metrics/cost.ts`: sum usage entries per model × `config/prices.json` (research R11)
- [X] T043 [US2] Extend `benchmark/harness/src/run.ts` to run jscpd and Semgrep at the start commit and at completion, saving `jscpd-start.json`, `jscpd-final.json`, `semgrep-start.json`, `semgrep-final.json`, `start.diff`, `final.diff` into the run's `evidence/`
- [X] T044 [US2] Implement `benchmark/harness/src/metrics/index.ts` and the `bench metrics <runId>` command: compute all metrics from evidence only, write them with `metricsVersion: "1"` into `run.json`, print them (`--json` supported)
- [X] T045 [US2] Implement `benchmark/harness/src/lifecycle.ts` and wire in `cli.ts`: `bench correct` (standard template with failing check names and first 50 lines of output; `--free-text` flagged), `bench edit` (capture operator diff to `evidence/edits/<n>.diff`, then re-check), `bench check`, `bench outage start|end` (> 30 min forces restart), `bench restart` (new attempt from start state, previous attempt kept, once per task), `bench resume` (continue a crashed session; not a correction), `bench flag`, `bench recheck` (re-run current checks on the stored final bundle); each rejects commands invalid for the current state with exit 3
- [X] T046 [US2] Implement `benchmark/harness/src/review.ts` and wire `bench review start|finish <runId> --issues <file>`: time the review, validate categories and severities against `review-checklist.md`, save `evidence/review.json`
- [X] T047 [US2] Write `benchmark/protocol.md`: the 9 metric definitions (FR-013), common check set (FR-014), time boxes (FR-015), correction policy and operator response expectation, outage/restart/update/ambiguity rules from the spec's edge cases, evidence retention until Gate 4 (FR-023); it explains what `bench` enforces and adds no rule of its own
- [ ] T048 [US2] Validate the lifecycle on SMOKE for both agents: introduce a failing acceptance assertion, run, `bench correct`, pass, review, run `bench metrics` twice and diff the outputs; record the outcome in `benchmark/results/smoke/NOTES.md`
- [X] T068 [US2] Replay tool calls over file contents in `benchmark/harness/src/metrics/replay.ts` (start-state files read from `evidence/final.bundle`) so attribution and rework compare whole lines when an edit carries only a fragment of a line (Claude Code Edit); unit tests in `benchmark/harness/tests/metrics.test.ts` (research R5, R6)

**Checkpoint**: Measurement is complete, tool-enforced, and reproducible.

---

## Phase 5: User Story 3 - Record the baseline without Codebase (Priority: P1)

**Goal**: 20 baseline runs (10 tasks × 2 agents) recorded with all metrics, and a per-agent baseline report that answers G0.

**Independent Test**: `benchmark/results/baseline/report.md` lists all 9 metrics per task and per category median for each agent separately, every value links to a run record, and every G0 criterion is marked with evidence.

**Depends on**: US1 (frozen task set) and US2 (measurement).

### Tests for User Story 3

- [X] T049 [P] [US3] Write `benchmark/harness/tests/report.test.ts`: per-category medians and totals computed per agent; a report never pools agents; mixed `metricsVersion` or manifest fingerprints are refused; timed-out runs are included at their time-box value

### Implementation for User Story 3

- [X] T050 [US3] Implement `benchmark/harness/src/plan.ts` and wire `bench plan --condition <c> [--seed <n>]` (seeded shuffle per agent, machine info, manifest fingerprint → `benchmark/results/<c>/plan.json`) and `bench status` (state per run, elapsed vs time box, next task per agent)
- [X] T051 [US3] Implement `benchmark/harness/src/report.ts` and wire `bench report --condition <c>`: write `report.json` and `report.md` with task-set version, agent configs, plan, per-run metrics and flags, per-task values, per-category medians, totals per agent, incidents, limitations (single run per task, within-run rework, headless mode), and the G0 checklist with evidence links (FR-022)
- [X] T072 [US3] Add the spend cap: `benchmark/harness/src/budget.ts`, `bench budget --condition <c> [--usd <n> --note <text>]`, `bench run` refusing a non-smoke attempt (first or restart) without a budget or once recorded spend reaches it, spend and budget in the report; unit tests in `benchmark/harness/tests/budget.test.ts` (analysis R4)
- [ ] T074 [US3] Operator: estimate baseline spend from the smoke-run costs (`readiness.md` step C2), then set it with `pnpm bench budget --condition baseline --usd <amount> --note "<basis>"` — before T053 (analysis R4)
- [X] T080 [US3] Make fixing an acceptance check after the freeze possible, or drop it from `benchmark/protocol.md`: today a manifest bump makes `bench run` refuse the plan (`run.ts`, `plan.ts`: plans are never regenerated) and `bench report` refuse earlier runs — before T052
- [ ] T052 [US3] Run `pnpm bench plan --condition baseline` to create `benchmark/results/baseline/plan.json` (FR-016, FR-017)
- [ ] T053 [US3] Execute the Claude Code lane: `pnpm bench run --agent claude-code --condition baseline` for each of its 10 planned tasks, handling corrections/outages per `benchmark/protocol.md`, then `pnpm bench review start|finish` for each run — operator reviews; results in `benchmark/results/baseline/claude-code/`
- [ ] T054 [P] [US3] Execute the Codex lane concurrently in a second terminal with `--agent codex`, same procedure; results in `benchmark/results/baseline/codex/`
- [ ] T055 [US3] Run `pnpm bench metrics` for all 20 runs and `pnpm bench report --condition baseline` to produce `benchmark/results/baseline/report.json` and `benchmark/results/baseline/report.md` (SC-002, SC-006)
- [ ] T056 [US3] Record the G0 result (pass/fail, date, link to `benchmark/results/baseline/report.md`) in the Gate Log of `specs/001-v1-roadmap/spec.md`, set catalog entry 002 status to Done, and add a Revision Log entry

**Checkpoint**: Baseline recorded; Phase 1 may start if G0 passed.

---

## Phase 6: User Story 4 - Make the Phase 4 comparison trustworthy (Priority: P2)

**Goal**: The Phase 4 run plan and comparison method are defined now and supported by the records, so spec 014 only executes them.

**Independent Test**: `benchmark/protocol.md` states which runs happen in Phase 4 per agent, under which condition, and how a changed agent version is handled; schemas accept condition `codebase` and keep the agent version needed for same-version comparison.

- [X] T057 [US4] Add a "Phase 4 comparison" section to `benchmark/protocol.md`: per agent, all 10 tasks with Codebase; if the agent version changed, a random half re-run without Codebase on the new version and the other half with Codebase, then swapped (FR-020); Codebase-condition seeds must pass the same seed suites; comparison by per-category medians and totals, speed-up = baseline time ÷ Codebase time, each v1 target evaluated per agent against same-version results when available (FR-021)
- [X] T058 [P] [US4] Write `benchmark/harness/tests/schemas.test.ts`: RunPlan and RunRecord accept condition `codebase`; RunRecord keeps `agentConfig.version` and `model`; Report groups by agent and condition
- [X] T059 [US4] Update catalog entry 014 in `specs/001-v1-roadmap/spec.md` to point to the "Phase 4 comparison" section of `benchmark/protocol.md` and note that Gate 4 must state whether both agents or one must meet the targets

**Checkpoint**: Spec 014 can be specified from existing documents with no new protocol design.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T060 [P] Write `benchmark/README.md` (purpose, link to `benchmark/protocol.md` and `specs/002-benchmark-baseline/quickstart.md`, command list) in under one page
- [X] T061 Run `pnpm typecheck` and `pnpm test` in `benchmark/`, then search `benchmark/results/` for API-key-shaped strings with the check in `benchmark/harness/src/redact.ts`; fix any finding
- [ ] T062 Run the validation steps of `specs/002-benchmark-baseline/quickstart.md` (kit self-test, reproducibility diff on one baseline run, report regeneration) and confirm results match the stored report
- [X] T066 Produce the bootstrap evidence report required by constitution v1.1.0 Principle V in `specs/002-benchmark-baseline/evidence.md`: exact commands, exit status and date for `pnpm typecheck`, `pnpm test`, Semgrep with `benchmark/config/semgrep-rules.yml` (no high-severity finding) and jscpd with `benchmark/config/jscpd.json` on `benchmark/harness/` and `benchmark/tasks/`; any failing item blocks reporting 002 as done (analysis C2)
- [X] T067 Write end-to-end tests in `benchmark/harness/e2e/` run with `pnpm test:e2e` inside WSL: a full SMOKE lifecycle with a stand-in agent (`fixtures/fake-claude.mjs`) through the real workspace, 5-step common check set, correction, finalize, review, metrics and recheck; and the unmocked isolation guard refusing `bench run`; documented in `benchmark/TESTING.md`
- [X] T081 Bring stale records up to date: reorder `readiness.md` so the freeze comes after the smoke runs; in `specs/001-v1-roadmap/spec.md` the catalog header, Revision Log entries for 2026-10-19 and 2026-12-08, the Phase 0 re-estimate owed after T027, and G0's metric list (8 named, 9 required); the work log's environment table and remaining-work list
- [ ] T071 Operator: decide roadmap decision D7 (hours per week for Codebase) and keep the effort log in `specs/002-benchmark-baseline/work-log.md` (hours per session and task group) up to date; compare with the Phase 0 estimate after T027 (analysis R5)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Setup; blocks all stories. T063, T064 and T069 (operator setup) must finish before T021; T021 (smoke runs) closes the phase.
- **US1 (Phase 3)** and **US2 (Phase 4)**: both start after Foundational and can proceed in parallel
  (task authoring and harness metrics touch different files).
- **US3 (Phase 5)**: depends on US1 (frozen set, T036) and US2 (metrics and lifecycle, T048). T074 (budget set) must finish before T053/T054.
- **US4 (Phase 6)**: depends on T047 (protocol.md exists); independent of US3, can run any time after.
- **Added 2026-12-08**: T075 before T034; T076 before T032 (T03) and T034; T077, T078 and T079 before T036; T080 before T052.
- **Polish (Phase 7)**: after US3. T066 (bootstrap evidence) is the last task before 002 can be reported done.

### Within Stories

- US1: contracts (T024–T026) → reference apps (T027–T029) → seed variants (T030) → seed suites and acceptance checks (T031–T034) → manifest code (T035) → validate and freeze (T036).
- US2: tests T037 first (fail) → metric modules T038–T042 → T043 → T044 → lifecycle T045, review T046 → protocol T047 → validation T048.
- US3: T049 → T050, T051 → T052 → T053 ∥ T054 → T055 → T056.

### Parallel Opportunities

- Setup: T003–T008 together.
- Foundational: T011–T015, then T017 ∥ T018.
- US1: T023–T026 together; T028 ∥ T029 after T027 starts the pattern; T031–T034 together.
- US2: T037–T042 together (separate files).
- US3: the two agent lanes T053 ∥ T054 (research R12).
- US1 ∥ US2 as whole phases.

## Parallel Example: User Story 2

```bash
Task: "Write metrics tests in benchmark/harness/tests/metrics.test.ts"
Task: "Implement benchmark/harness/src/metrics/attribution.ts"
Task: "Implement benchmark/harness/src/metrics/rework.ts"
Task: "Implement benchmark/harness/src/metrics/quality.ts"
Task: "Implement benchmark/harness/src/metrics/cost.ts"
```

## Implementation Strategy

### MVP (User Story 1)

1. Setup + Foundational (ends with both smoke runs passing).
2. US1: task set authored, validated, frozen. Stop and check SC-001 and SC-004.

### Incremental Delivery

1. US1 ∥ US2 → a frozen set and a reproducible measurement tool (validated on SMOKE).
2. US3 → 20 runs and the baseline report → G0 recorded in the roadmap.
3. US4 → Phase 4 comparison documented; can be done during the long baseline runs.

### Time budget (roadmap Phase 0: 7–10 days)

Original split: Setup + Foundational ~1.5 days, US1 ~3 days, US2 ~1 day, US3 ~3 days, US4 + Polish
~0.5 day.

Re-estimate of the remaining work (2026-10-18, analysis R2), in engineer-days:

| Work | Tasks | Estimate |
| --- | --- | --- |
| Operator setup and smoke runs | T063, T064, T069, T021, T048 | 0.5–1 |
| Intake and task contracts | T070, T024–T026 | 0.5–1 |
| Reference apps, agent-assisted, unmeasured | T027–T029 | 3–4.5 (1–1.5 each) |
| Seed variants, seed suites, acceptance checks, freeze | T030–T036 | 2–2.5 |
| Baseline runs, reviews, report, G0 | T074, T052–T056, T062 | 3–3.5 |
| **Remaining total** | | **9–12.5** |

The kit work already done (about 3 days) is not included. The remaining work alone exceeds the
roadmap's 7–10 day Phase 0 estimate. After T027, compare the real hours in the work log's effort
log with this table, and record a re-estimate in the roadmap's Revision Log before US3 starts.

## Notes

- Task IDs are stable: T063–T074 were added after implementation started (2026-10-16 and 2026-10-18) and placed in their phase instead of renumbering; their dependencies are stated above.

- [P] tasks touch different files and have no dependency on unfinished tasks.
- Never edit `benchmark/tasks/`, `benchmark/seeds/`, or `benchmark/config/` after T036 without re-validating, bumping the manifest version, adopting it in the plan and rechecking earlier runs (`benchmark/protocol.md` §6, T080).
- Agents must never see `benchmark/`; workspaces live only under `/srv/bench-work/<agent>/runs/`, and `bench run` probes this before every run.
