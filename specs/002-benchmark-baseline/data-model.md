# Data Model: Benchmark and Baseline

All records are files validated by Zod schemas in `benchmark/harness/src/schemas.ts`. Field
formats are detailed in [contracts/run-record.md](contracts/run-record.md) and
[contracts/task-contract.md](contracts/task-contract.md).

## TaskContract (`benchmark/tasks/<id>/contract.md`, front matter + body)

| Field | Type | Rules |
| --- | --- | --- |
| id | `T01`…`T10` | Unique; matches folder |
| category | `create-app` \| `add-feature` \| `change-feature` | 3 / 4 / 3 across the set (FR-001) |
| title, goal | text | Sanitized: no client names, personal data, credentials (FR-002) |
| domain | text | Business domain; not team task manager; listed in the report so decision D4 picks app #2 outside it (FR-006) |
| origin | `real` | `representative` | Taken from a delivered project, or representative of the operator's work; shown in the report (FR-002) |
| acceptanceCriteria | list of user-observable statements | Each maps to ≥ 1 acceptance test (FR-004) |
| uiVocabulary | list of labels (EN, plus AR for T03) | Labels the checks rely on; given to the agent |
| start | `empty` \| `<bundle>@<tag>` (e.g. `S1-backoffice@T04`) | Empty for create-app; seed required for add/change tasks (FR-008) |
| timeBoxMinutes | 480 \| 180 \| 120 | By category (FR-015) |
| effortMix | `{ generic, partlyReusable, domainSpecific }` in % | Sums to 100; set average within ±10 of 40/30/30 (FR-005) |
| reference | `{ seed: <bundle>@<tag>, patch? }` | Used only by validation, never shown to agents |
| before specs | `tasks/<id>/before/*.spec.ts` (optional folder, seeded tasks only) | Run on the start state before the candidate is built on the same database; hand identities to the acceptance specs through the JSON file in `BEFORE_STATE_FILE` (research R8) |

## SeedSnapshot (`benchmark/seeds/<seed>.bundle` + `<seed>.suite/`)

| Field | Type | Rules |
| --- | --- | --- |
| id | `S1-backoffice` \| `S2-workflow` \| `R3-catalog` | R3 is a reference only (no variants) |
| condition | `baseline` \| `codebase` | Codebase seeds are added in Phase 4 |
| variants | map task id → git tag | One tag per add/change task |
| seedSuite | Playwright specs | Seed must pass before any run (FR-008) |

## TaskSetManifest (`benchmark/manifest.json`)

| Field | Type | Rules |
| --- | --- | --- |
| version | semver | Bumped on any change after first freeze |
| frozenAt | ISO datetime | |
| files | map path → sha256 | Covers tasks/ (except SMOKE), seeds/, config/, stack-profile.md, review-checklist.md, playwright.config.ts |
| fingerprint | sha256 of `files` | `bench run` refuses to start on mismatch (FR-009) |
| validation | map task id → `{ failsOnStart, passesOnReference, seedPasses, beforePasses, acceptanceSeconds, filesFingerprint, at }` | All true, reference check ≤ 600 s (before phase and both builds included), and taken on the current files before freeze is accepted. `beforePasses` is true when the task has no `before/` folder, otherwise only when its before specs passed on the start state in both checks; an entry without it predates the before step and is refused |

## AgentConfig (`benchmark/config/agents/<agent>.json`)

| Field | Type | Rules |
| --- | --- | --- |
| agent | `claude-code` \| `codex` | |
| user | Linux user name | Agent runs as this user (research R2) |
| version, model | string | Pinned (FR-011); `bench run` refuses if the CLI reports another version |
| launch | `launchArgs`, `resumeArgs`, `configHomeEnv`, `env`, `secretEnv` | Headless mode, isolated config home, auto-update off (research R2, R3) |
| settings | object | Behavior-relevant settings recorded verbatim |
| machine | `{ os, cpu, cores, ramGb, docker }` | Captured at plan time and per run |

## Budget (`benchmark/results/<condition>/budget.json`)

| Field | Type | Rules |
| --- | --- | --- |
| usd | number > 0 | Current cap for the condition; `bench run` refuses a new attempt once recomputed spend reaches it (not used for `smoke`) |
| history | list of `{ at, usd, note }` | Every change is kept; the note records the basis of the estimate |

Not part of the frozen task set (lives under `results/`, so changing it never changes the fingerprint).

## RunPlan (`benchmark/results/<condition>/plan.json`)

| Field | Type | Rules |
| --- | --- | --- |
| condition | `baseline` \| `codebase` | `smoke` runs are never planned |
| prngSeed | integer | Recorded before first run (FR-016) |
| order | map agent → ordered task ids | Independent shuffle per agent (FR-017) |
| manifestFingerprint | sha256 | Must equal current manifest for `bench run`; changed only by `bench plan --adopt-manifest` after a check fix (`benchmark/protocol.md` §6), which keeps seed and order |
| manifestVersion | semver | Task set version of `manifestFingerprint` |
| manifestHistory | list of `{ fingerprint, version, replacedAt, reason }` | Task sets the plan used before, oldest first; appended by `--adopt-manifest`, never edited. The report accepts runs made on them only when their latest recheck ran on the current set |

## Run (`benchmark/results/<condition>/<agent>/<task>/attempt-<n>/`)

Identity: `runId = <condition>-<agent>-<task>-<attempt>`.

| Field | Type | Rules |
| --- | --- | --- |
| runId, condition, agent, taskId, attempt | | attempt > 1 only after an allowed restart |
| category, timeBoxMinutes | | Copied from the contract |
| agentConfig | AgentConfig snapshot | |
| observedVersion | string | What the CLI reported at run start (8-of-10 rule) |
| machine, workspace | | Machine info; workspace path under `/srv/bench-work/<agent>/runs/` |
| state | RunState | Derived from events, see state machine |
| manifestFingerprint | sha256 | |
| startCommit, finalCommit | git sha in workspace | |
| events | `events.jsonl` (append-only) | See RunEvent |
| metrics, metricsVersion | MetricValues, string | Recomputed by `bench metrics`, never edited by hand |
| flags | set of `intervention`, `free-text-correction`, `manual-edit`, `outage`, `restart`, `resumed-after-crash`, `time-box-exceeded`, `concurrent`, `ambiguous-task` | Derived from events; `intervention` and `ambiguous-task` set with `bench flag` |
| evidence | folder | See contracts/run-record.md: transcripts, diffs, check logs, scanner outputs, final bundle, review |

### RunEvent

`{ at: ISO datetime, type, data }` with `type` one of: `run.started`, `agent.exited`
(`{ exitCode, sessionId }`), `check.started`, `check.finished` (`{ index, passed, results[] }`),
`correction.sent` (`{ template | freeText }`), `edit.recorded` (`{ note, diff }`),
`outage.started`, `outage.ended`, `run.resumed`, `run.flagged` (`{ flag, note }`),
`timebox.exceeded`, `run.completed`, `run.restarted`, `run.invalidated`, `run.rechecked`
(`{ index, passed, results[], manifestFingerprint }`), `review.started`, `review.finished`.

### Run state machine

```text
planned ─► running ─► done-reported ─► checking ─┬─► completed
              ▲                                  └─► failed-check
              ├── correction.sent ◄──────────────────────┤
              ├── run.resumed (crash, not a correction) ◄┤
              └── edit.recorded ─► checking ◄────────────┘
running/done-reported/checking/failed-check ─► timed-out   (time box reached; time = time box)
running/done-reported/checking/failed-check ─► restarted   (new attempt from start; once per task)
any ─► invalid                              (manifest mismatch, task replaced)
```

- First-pass success is true only if the first `check.finished` after the first `agent.exited`
  has `passed = true`.
- Outage intervals are excluded from time; an outage > 30 minutes forces `run.restarted`.

## MetricValues

| Metric | Unit | Source |
| --- | --- | --- |
| timeToWorking | minutes (null + flag if timed out → time box) | events |
| agentWrittenShare | 0–1 | diff + normalized transcript (research R5) |
| firstPassSuccess | boolean | events |
| humanCorrections | count | `correction.sent` + `edit.recorded` after first `agent.exited` |
| rework | lines | normalized transcript (research R6) |
| duplicatedBlocksPer1k | number | jscpd start vs final |
| securityFindingsPer1k | `{ high, medium }` | Semgrep start vs final |
| reviewMinutes, reviewIssues | minutes, map category → count | review record |
| cost | `{ tokens: { input, output, cacheRead, cacheWrite }, usd }` | transcript usage × prices |
| changedLines | count | diff (denominator for per-1k metrics) |

## Review (`evidence/review.json`)

`{ reviewer, startedAt, finishedAt, minutes, issues: [{ category, severity, note }] }` with
categories fixed by `review-checklist.md`: correctness, security, permissions-and-tenancy,
duplication, consistency, maintainability (FR-019).

## BaselineReport (`benchmark/results/baseline/report.{json,md}`)

Task set version + fingerprint, agent configs, plan (seed, orders and `manifestHistory`, the task
sets the plan replaced), per-run metrics and flags, per-task values, per-category medians and
totals **per agent** (never pooled), incidents, stated limitations (single run per task,
within-run rework, headless mode), and the G0 checklist with evidence links (FR-022).
`earlierSetRuns` lists each counted run made on a replaced task set (`benchmark/protocol.md` §6):
`{ runId, state, ranOn: { version, fingerprint }, recheck: { index, passed } }`, where `recheck`
is its latest recheck, which must have run on the report's task set. The run keeps its original
outcome and metrics; a recheck verdict that differs from it is also listed under incidents.
