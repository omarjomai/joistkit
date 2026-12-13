# Implementation Plan: Benchmark and Baseline

**Branch**: `002-benchmark-baseline` | **Date**: 2026-10-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-benchmark-baseline/spec.md`

## Summary

Build a small, self-contained benchmark kit in `benchmark/` that freezes 10 task contracts with
black-box acceptance checks, runs plain Claude Code and Codex headlessly against each task in
isolated workspaces, records every run as an append-only event log plus raw evidence, and
recomputes all 9 metrics deterministically from that evidence. A `bench` CLI drives the whole
protocol (freeze → validate → plan → run → correct → review → metrics → report) so the protocol
is enforced by the tool, not by discipline. The same kit is reused unchanged by spec 014 with
`--condition codebase`.

## Technical Context

**Language/Version**: TypeScript (`strict: true`, erasable syntax only) run directly by Node.js 24
LTS via native type stripping; no build step.

**Primary Dependencies**: Zod (record and contract validation), Playwright Test (acceptance
checks), jscpd (duplication), Semgrep CE (security, pinned local rule snapshot), Mailpit container
(email capture). Agents under test: Claude Code (headless, stream JSON), Codex CLI (`exec`, JSON
events). Versions are pinned in `benchmark/config/` at freeze time.

**Storage**: Plain files in the repository: Markdown task contracts, JSON manifest, JSONL event
logs, JSON run records, raw evidence folders. Run workspaces live outside the repository.

**Testing**: Vitest for harness unit tests (metric computation against fixture transcripts and
diffs); Playwright for the acceptance checks themselves; `bench validate-task` proves each check
fails on its starting state and passes on its reference solution.

**Target Platform**: WSL2 Ubuntu 24.04 on the operator's Windows 11 machine, Docker Desktop with
WSL integration. The harness runs as the operator; each agent runs inside WSL as its own Linux user
(`bench-claude-code`, `bench-codex`) launched through `sudo` (research R2).

**Project Type**: CLI tool plus a data/evidence repository (benchmark kit).

**Performance Goals**: Metric recomputation for one run < 1 minute; one acceptance check run
< 10 minutes; two runs (one per agent lane) can execute concurrently.

**Constraints**: Agents must not see the benchmark folder, acceptance checks, other runs, or the
operator's personal agent configuration; `bench run` enforces this with an isolation probe before
every run. Evidence must not contain secrets; every metric must be reproducible from stored
evidence alone (SC-003).

**Scale/Scope**: 10 tasks, 2 seed apps (with variants), 3 reference apps, 20 baseline runs,
~20 evidence folders.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies how | Status |
| --- | --- | --- |
| I. Executable Rules Over Documentation | Protocol rules are enforced by `bench`: fingerprint check before every run, time-box kill, event schema validation, metric recomputation; the protocol document only explains them. | Pass |
| II. Compose Modules | Not applicable: the baseline must exclude Codebase by design (spec FR-010). The kit itself has no module needs. | N/A |
| III. Module Contracts and Boundaries | Not applicable (no Codebase modules). | N/A |
| IV. Secure by Default | Sanitized task contracts (FR-002); evidence redaction of known secret values; each agent runs as its own Linux user with only named variables passed (model API key, config home), cannot read the kit, `/mnt/c`, the operator home or the other agent's work (probed before every run). Residual risk: agent users are in the `docker` group, which is root-equivalent; isolation stops accidental reads, not a deliberate escape (stated in the report). | Pass |
| V. Verified Before Done | Harness code has Vitest tests on fixtures; every acceptance check is validated fail-on-start / pass-on-reference before freeze. `codebase verify` does not exist yet, so constitution v1.1.0's bootstrap evidence applies: task T066 records typecheck, tests, Semgrep and jscpd results for the kit in `evidence.md`, and 002 is not done until every item passes. | Pass (evidence via T066) |
| VI. Toolkit, Not Runtime; deterministic CLI | `bench` is non-interactive, supports `--json`, and recomputes identical metrics from the same evidence. The kit does not run inside benchmark apps. | Pass |
| VII. Measured, Not Felt | This feature implements it: baseline recorded before Phase 1, clock- and tool-based metrics. | Pass |
| VIII. Prove Reuse Before Expanding Scope | Only what the spec needs; `condition` field exists because spec FR-020 defines the Phase 4 plan; no dashboards, no database, no hosted service. | Pass |
| Stack profile | Kit uses the constitution's language (TypeScript strict) and tools (Vitest, Playwright, jscpd, Semgrep). `benchmark/` is a standalone package so it does not pre-empt decision D1 (workspace tooling, spec 003). | Pass |

**Post-design re-check (after Phase 1)**: Pass. No violations; Complexity Tracking is empty.
**Re-check 2026-10-16** (constitution v1.1.0, analysis fixes C2 and H1): Pass; rows IV and V
updated.

## Project Structure

### Documentation (this feature)

```text
specs/002-benchmark-baseline/
├── plan.md              # This file
├── research.md          # Phase 0 decisions
├── data-model.md        # Entities, fields, run state machine
├── quickstart.md        # End-to-end validation guide
├── contracts/
│   ├── bench-cli.md             # bench commands, inputs, outputs, exit codes
│   ├── app-runtime-contract.md  # what every benchmark app must expose (given to agents)
│   ├── task-contract.md         # task contract format
│   └── run-record.md            # event log, run record, review record, report formats
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
benchmark/
├── package.json             # standalone package; pinned tool versions
├── tsconfig.json            # strict, erasableSyntaxOnly, noEmit
├── protocol.md              # human-readable protocol (explains, never adds rules)
├── stack-profile.md         # the ONLY briefing given to agents besides the task contract
├── review-checklist.md      # fixed review categories (FR-019)
├── manifest.json            # task set version + per-file fingerprints (written by `bench freeze`)
├── config/
│   ├── agents/claude-code.json   # isolated user, pinned version, model, flags, env
│   ├── agents/codex.json
│   ├── prices.json               # per-model token prices used for cost
│   ├── ignore.json               # paths excluded from line counts
│   ├── jscpd.json                # fixed threshold and ignores
│   └── semgrep-rules.yml         # frozen local rule snapshot
├── scripts/
│   ├── setup-isolation.sh        # one-time: agent users, groups, work roots, sudoers, /mnt/c mode
│   ├── check-env.sh              # environment and isolation checks
│   ├── snapshot-semgrep-rules.sh # freezes the Semgrep rule set
│   └── build-seed.sh             # reference/<name> (+ variant patches) → seeds/<name>.bundle
├── reference/
│   ├── S1-backoffice/            # reference app source (pnpm workspace); the bundle is built from it
│   └── S1-backoffice.variants/   # one patch per seed variant (T030)
├── tasks/
│   ├── _support/app.ts           # shared acceptance helpers (common UI vocabulary, mail)
│   ├── SMOKE/                    # tooling check, never part of the frozen set
│   └── T01..T10/
│       ├── contract.md           # task contract (contracts/task-contract.md), incl. reference
│       ├── acceptance/*.spec.ts  # black-box Playwright checks
│       └── reference.patch       # change tasks only: patch applied to the reference seed
├── seeds/
│   ├── S1-backoffice.bundle, S2-workflow.bundle, R3-catalog.bundle   # git bundles, one tag per variant
│   └── S1-backoffice.suite/, S2-workflow.suite/                       # seed suites
├── harness/
│   ├── src/
│   │   ├── cli.ts                # command dispatch (node:util parseArgs)
│   │   ├── manifest.ts           # freeze / verify fingerprints
│   │   ├── run.ts                # workspace setup, agent launch, time box, events
│   │   ├── lifecycle.ts          # correct, edit, check, resume, outage, restart, flag, recheck
│   │   ├── isolation.ts          # run-as-agent-user wrapper and isolation probe
│   │   ├── workspace.ts          # workspaces, snapshots, diffs, bundles
│   │   ├── plan.ts               # seeded per-agent order, status
│   │   ├── agents/claude-code.ts # launch + transcript normalizer
│   │   ├── agents/codex.ts
│   │   ├── checks.ts             # common check set + acceptance runner
│   │   ├── metrics/              # time, attribution, rework, duplication, security, cost
│   │   ├── review.ts
│   │   ├── report.ts
│   │   └── schemas.ts            # Zod schemas = single source for all records
│   └── tests/
│       ├── fixtures/             # tiny recorded transcripts, diffs, scanner outputs
│       └── *.test.ts
└── results/
    └── baseline/
        ├── plan.json             # randomized order per agent + PRNG seed
        ├── claude-code/T01/attempt-1/   # run.json, events.jsonl, evidence/
        ├── codex/T01/attempt-1/
        ├── report.md
        └── report.json
```

**Structure Decision**: One standalone `benchmark/` package at the repository root. It is tooling
and data, not product code, so it stays outside the future Codebase workspace whose layout spec
003 will decide. Run workspaces are created under `/srv/bench-work/<agent>/runs/<run-id>/` inside
WSL, shared only with that agent's group and closed to it once the run ends; agents never reach
`benchmark/`, the other agent's runs, or their own earlier runs.

## Complexity Tracking

No constitution violations to justify.

## Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Building 3 reference apps and 2 seeds takes longer than planned | Phase 0 exceeds 7–10 days | Build references with agent help (unmeasured); derive seeds from references by removing the feature under test (research R7) |
| Agent CLI flags or transcript formats differ from what research assumed | Runner or attribution breaks | Pin versions; first task in tasks.md is a smoke run per agent that validates the normalizer before freeze |
| Two concurrent lanes contend for CPU/Docker | Noisy times | Record concurrency per run; lanes are symmetric; machine minimums in quickstart |
| Headless mode differs from interactive daily use | Baseline not identical to "how I normally work" | Same mode for both conditions in Phase 4; stated in report |
