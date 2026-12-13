> **Renamed (2026-12-12):** the project is now **Joistkit** (packages `@joistkit/*`, CLI `joist`). Specs and work-logs keep their original wording ("Codebase", `@codebase/*`, `codebase verify`) as history.

# Feature Specification: Codebase v1 Roadmap (Master Spec)

**Feature Branch**: `001-v1-roadmap`

**Created**: 2026-10-02

**Status**: Draft

**Input**: User description: "i need to creat a spec to refer to the timline of the project means this
is a huge project so i need to split it into many specs just this spec is a reference to all the
upcoming specs so i need to think largly the i will execute step by step"

**Sources**: `Codebase v1 Spec.md`, `Codebase Purpose and Measured Impact.md`,
`.specify/memory/constitution.md` (v1.0.0 when written; v1.1.0 since 2026-10-16; v1.2.0 since 2026-12-08)

## Purpose of This Spec

This is the **master spec** for Codebase v1. It does not describe a feature to build. It
describes **how v1 is split into smaller child specs**, in what order they run, what each one
must deliver, which decisions each one resolves, and which gate must pass before the next phase
starts. Every later spec (002 onward) MUST point back to this document and to its phase.

Each child spec goes through the normal cycle on its own:
`/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` →
`/speckit-implement`, then its status is updated here.

## User Scenarios & Testing *(mandatory)*

The users of this roadmap are the **project owner** (who executes specs one at a time) and the
**coding agents** that work on each child spec.

### User Story 1 - Know exactly what to specify next (Priority: P1)

The owner opens the roadmap, sees the full list of child specs grouped by phase, picks the next
one whose dependencies are done, and starts it with the prepared starter description, without
re-reading both source documents.

**Why this priority**: The whole point of the roadmap is to turn one huge project into a
sequence of small, executable steps. Without it, each new spec risks overlapping or missing
scope.

**Independent Test**: Pick any item from the v1 scope in the source spec and confirm the
Traceability Matrix assigns it to exactly one child spec, and that spec's catalog entry contains
a starter description ready for `/speckit-specify`.

**Acceptance Scenarios**:

1. **Given** spec 002 is Done and nothing else has started, **When** the owner looks for the next
   spec, **Then** the roadmap shows 003 as the only startable spec in Phase 1 and gives its
   starter description.
2. **Given** a v1 scope item such as "copy-in installation with recorded provenance", **When** the
   owner searches the Traceability Matrix, **Then** exactly one child spec (010) owns it.
3. **Given** an item listed as "Out of v1", **When** someone proposes a spec for it, **Then** the
   roadmap shows it has no child spec and is deferred until after Gate 4.

---

### User Story 2 - Move between phases only through gates (Priority: P1)

Before starting the first spec of a new phase, the owner checks the previous phase's gate
criteria against real evidence (verification reports, test results, benchmark data) and records
pass or fail in the Gate Log.

**Why this priority**: The constitution requires that a phase starts only after the previous
gate passes, and that a failed Gate 4 leads to fixing module contracts before building anything
new. Gates are what keep the investment inside its payback window.

**Independent Test**: For any gate, each criterion can be answered yes/no from a produced
artifact (report, test run, benchmark log) with no judgement call.

**Acceptance Scenarios**:

1. **Given** all Phase 1 specs are Done, **When** the owner evaluates Gate 1, **Then** every
   criterion maps to evidence and the result (pass/fail, date, evidence link) is recorded in the
   Gate Log.
2. **Given** Gate 2 fails on one criterion, **When** the owner tries to start spec 011, **Then**
   the roadmap marks 011 as blocked and points to the failing criterion.
3. **Given** Gate 4 fails, **When** the owner plans the next work, **Then** the roadmap directs
   them to a contract-fix spec and forbids new modules, profiles, or post-v1 work.

---

### User Story 3 - Resolve open decisions at the right time (Priority: P2)

Every open question from the source spec is assigned to the child spec that must resolve it, with
a "decide before" point, so no decision blocks work by surprise and none is made too early.

**Why this priority**: Seven decisions are still open (workspace tooling, auth approach, app #2
domain, design-system location, Crystal integration, web framework confirmation, time budget).
Each one blocks a specific spec, not the whole project.

**Independent Test**: Every row in the Decision Register names one owning spec, a deadline phase,
and a current status; none is owned by "TBD".

**Acceptance Scenarios**:

1. **Given** spec 003 is starting, **When** the owner runs `/speckit-clarify` on it, **Then** the
   workspace-tooling and design-system-location decisions are raised there and recorded in the
   Decision Register once answered.
2. **Given** a decision changes a constitution constraint (e.g. switching workspace tooling),
   **When** it is recorded, **Then** the register flags that a constitution amendment is required.

---

### User Story 4 - Track progress and keep the roadmap current (Priority: P2)

After each child spec changes stage, the owner updates its status in the Spec Catalog, so the
roadmap always shows where v1 stands.

**Why this priority**: The project runs for months part-time; the roadmap is the single place
to resume from after a break.

**Independent Test**: The catalog status of each spec matches the artifacts present in its
folder (spec only → Specified; plan present → Planned; tasks present → Ready; implementation
merged and verification green → Done).

**Acceptance Scenarios**:

1. **Given** spec 004 has a plan but no tasks, **When** the owner reads the catalog, **Then** its
   status is "Planned".
2. **Given** a child spec turns out too big during planning, **When** it is split, **Then** the
   new specs are added to the catalog with dependencies and the traceability rows are moved, with
   no scope item left unowned.

---

### User Story 5 - Re-plan with measured data after v1 (Priority: P3)

After Gate 4, the owner uses the benchmark results to re-estimate effort and decide the post-v1
order (upgrade engine, MCP server wrapping the CLI, mobile profile) as a new roadmap revision.

**Why this priority**: Needed only at the end of v1, but it closes the loop the constitution
requires ("Measured, Not Felt").

**Independent Test**: The roadmap has a Revision Log and a post-v1 section that is explicitly not
startable until Gate 4 passes.

**Acceptance Scenarios**:

1. **Given** Gate 4 passed, **When** the owner re-plans, **Then** a new roadmap revision records
   the measured speed-up, agent-written share, and first-pass success next to the targets.

### Edge Cases

- **A gate fails**: the next phase stays blocked; a remediation spec (next free number) is added
  to the current phase and must be Done before the gate is re-evaluated.
- **A child spec is too large to plan in one pass** (more than ~2 engineer-weeks): it is split
  into new specs; the roadmap is updated before work continues.
- **Spec numbers drift**: sequential numbering assigns the next free number, so child specs MUST
  be created in catalog order, or created with an explicit target directory matching the reserved
  number.
- **Scope creep**: a request for something listed in "Out of v1" is recorded in the post-v1
  backlog, never added to a v1 spec.
- **A decision invalidates finished work** (e.g. workspace tooling changes after Phase 1): the
  affected Done specs are reopened through a new remediation spec, not edited in place.
- **App #2 needs edits inside a module**: this is a contract failure (constitution Principle II);
  the fix goes into the module through a remediation spec, and Gate 4 is re-run.
- **The baseline benchmark is invalid or incomplete**: Phase 1 cannot start; 002 is re-run.

## Requirements *(mandatory)*

### Functional Requirements

**Structure of the roadmap**

- **FR-001**: The roadmap MUST divide v1 into five sequential phases: Phase 0 (baseline) and
  Phases 1–4, each ending with a gate.
- **FR-002**: The roadmap MUST list every child spec in a Spec Catalog with: number, short name,
  phase, goal, in-scope deliverables, explicit exclusions, dependencies, decisions it resolves,
  exit evidence, size estimate, status, and a starter description for `/speckit-specify`.
- **FR-003**: Every item in the v1 scope of the source spec, every one of the 12 architecture
  rules, and every CLI command MUST be assigned to exactly one child spec in the Traceability
  Matrix.
- **FR-004**: Every item listed "Out of v1" MUST appear in the post-v1 backlog and MUST NOT be
  owned by any v1 child spec.
- **FR-005**: Each gate MUST list criteria that can be answered yes/no from produced evidence.
- **FR-006**: Every open question from the source spec MUST appear in the Decision Register with
  an owning spec, a "decide before" point, and a status.

**Execution rules**

- **FR-007**: A child spec MUST NOT start implementation until all its listed dependencies are
  Done.
- **FR-008**: The first spec of a phase MUST NOT start until the previous phase's gate is recorded
  as passed in the Gate Log, unless the owner records an exception in the Revision Log; an
  exception never covers implementation unless it says so.
- **FR-009**: Each child spec MUST cite this roadmap (001), its phase, and the catalog entry it
  implements in its own Input/Sources line.
- **FR-010**: Each child spec MUST pass the constitution check during planning; deviations MUST
  be justified in that spec's plan, not in this roadmap.
- **FR-011**: When a child spec is split, merged, or added, the catalog, dependency map, and
  Traceability Matrix MUST be updated in the same change, and a Revision Log entry added.
- **FR-012**: Status values MUST be one of: Not started, Specified, Planned, Ready, In progress,
  Done, Blocked.
- **FR-013**: Effort MUST be tracked in engineer-weeks per phase; calendar dates are derived once
  the weekly time budget is decided (Decision D7).

### Phases and Gates

| Phase | Goal | Specs | Estimate | Gate |
| --- | --- | --- | --- | --- |
| 0 – Baseline | Measure today's workflow before building anything | 002 | 7–10 days | G0 |
| 1 – Foundation and reference app #1 | Primitives, checks, and a hand-built team task manager | 003–007 (with 004b, 005b) | 5–6 weeks | G1 |
| 2 – Modules and installation | Extract the 6 core modules; install them through plan/apply | 008–010 | 2–3 weeks | G2 |
| 3 – Graph and agent workflow | Code graph, focused context, full agent workflow | 011–012 | 1.5–2 weeks | G3 |
| 4 – App #2 and proof | Build app #2 with Codebase; run the benchmark; decide | 013–014 | 1.5–2 weeks | G4 |

Phases 1–4 total 8–11 engineer-weeks, matching the source spec. The 004 split into 004 and 004b (Revision Log, 2026-12-08) adds about one week to Phase 1, and the 005 split into 005 and 005b (Revision Log, 2026-12-09) adds about one more, which puts the phase estimates at 10–13, inside SC-007's +25% tolerance. Phase 0 is extra, required by the
constitution before Phase 1.

**G0 – Baseline recorded**
- The 10 benchmark tasks (3 create app, 4 add feature, 3 change feature) are written and frozen.
- Baseline runs without Codebase are complete for all 10 tasks with both Claude Code and Codex
  (20 runs, reported per agent), with all 9 metrics of spec 002 FR-013 recorded: time to working
  feature, agent-written share, first-pass success, human corrections, rework, duplicated blocks,
  security findings, review time, and cost.

**G1 – Reference app #1 works and is guarded**
- All 7 core flows of the team task manager work end to end (sign up and create organization,
  invite by email, accept invitation, create project, create and assign task, move task through
  statuses, view audit log).
- All required test groups pass: cross-organization isolation on every endpoint; member cannot
  invite, revoke, or archive; invalid invitations rejected and double acceptance idempotent;
  every state-changing operation audited; screens show loading, empty, error, and no-permission
  states in Arabic (RTL) and English.
- Architecture rules 1, 3 (type level), 4–11 fail the build when violated, proven by a seeded
  violation per rule.
- The verifier produces an evidence report on app #1.

**G2 – Modules install cleanly**
- The 6 core modules exist with complete manifests, their own tests, and short READMEs.
- App #1 runs on the installed modules with its full test suite passing unchanged.
- A fresh app shell installs the 6 modules through plan then apply in one pass with all checks
  green.
- Invalid installs are rejected: missing requirement, declared conflict, wrong profile, ownership
  collision.
- Drift check (rule 12) passes on untouched modules and fails on a seeded edit outside an
  extension point.

**G3 – Agents work from focused context**
- The graph is regenerated on every verification and answers all 5 query types.
- Graph checks catch seeded cross-module writes and unguarded operations (rules 2 and 3).
- Context queries return at most 10 files for any operation or module in app #1.
- A coding agent completes at least 3 pilot tasks on app #1 following the 6-step workflow, each
  ending with an attached evidence report.
- The agent guidance file fits on one page and states no rule that is not enforced by a check.

**G4 – v1 proven (go / no-go)**
- On the app #2 benchmark versus the G0 baseline: speed-up ≥ 1.7x; agent-written share < 30% of
  changed lines per feature; first-pass success > 70%; 0–1 human corrections per task;
  duplication and security findings per 1,000 lines below baseline.
- App #2 changes module folders only through configuration and extension points.
- If any criterion fails: contract-fix specs only; no new modules, profiles, or post-v1 work.

### Dependency Map

```text
002 ─► G0 ─► 003 ─► 004 ─┬─► 005 ─► 005b ─────────────────┐
                         └─► 004b ─► 006 ─► 007 ─────────┴─► G1
G1 ─► 008 ─► 009 ─► 010 ─► G2
G2 ─► 011 ─► 012 ─► G3
G3 ─► 013 ─► 014 ─► G4 ─► post-v1 roadmap revision
```

005 and 004b can run in parallel once 004 is Done; 005b follows 005; 006 follows 004b. All other specs run in sequence.

### Spec Catalog

Size: S ≤ 1 week, M 1–2 weeks. Status (2026-12-08): 002 is **In progress**; 003 is **Ready** (started before G0 by owner
decision on 2026-12-08); 004 is **In progress** (implementation started before 003 is Done, by owner
exception on 2026-12-08); 004b is **In progress** (implementation started before 004 is Done, by
owner exception on 2026-12-08); 005 is **In progress** (implementation started before 004 is Done,
by owner exception on 2026-12-09) and 005b is **Ready** (split on 2026-12-09; planned and tasked
on 2026-12-10; implementation waits for 005 Done, FR-007); 006 is **Planned** (2026-12-10; D3
resolved the same day; implementation waits for 004b Done, FR-007); every other entry is **Not
started**.

**002 – benchmark-baseline** · Phase 0 · M · depends on: none · Status: In progress (kit built and tested; task set being completed; operator setup, smoke runs, freeze and the 20 baseline runs remain; see `specs/002-benchmark-baseline/work-log.md`)
- Goal: freeze the 10-task benchmark and record the no-Codebase baseline.
- In: task set drawn from real work; measurement protocol for all 9 metrics; random assignment
  and swap rule for the second round; baseline run log.
- Out: any Codebase tooling.
- Exit evidence: baseline log covering all 10 tasks and 9 metrics.
- Starter: "Define the 10-task Codebase benchmark (3 create app, 4 add feature, 3 change feature)
  and the measurement protocol, then record the baseline using plain coding agents without
  Codebase. See roadmap 001, Phase 0."

**003 – app-shell-workspace** · Phase 1 · S · depends on: G0
- Goal: a new empty app can be created for the web-business profile with CI, container image,
  lint config, and design-system packages wired in.
- In: `codebase new`; workspace layout; CI pipeline with health check and migration step;
  consumption of design-system packages (tokens, components, page patterns, lint config).
- Out: modules, primitives, business features.
- Resolves: D1 workspace tooling, D2 web framework confirmation, D5 design-system location.
- Exit evidence: a freshly created shell builds, passes CI (the hosted pipeline once the project
  has a repository; until then the shell's local CI command), and runs locally and as a container.
- Starter: "Create the `codebase new <app> --profile web-business` command that produces an empty
  app shell with CI, container delivery, lint config and design-system packages. See roadmap 001,
  spec 003."

**004 – composition-primitives** · Phase 1 · M · depends on: 003
- Goal: the 8 server-side typed primitives exist and misuse fails at compile time.
- In: `defineApp`, `defineModule`, `defineEntity`, `defineOperation`, `can`, `defineEvent`, `on`,
  `defineJob`; every operation in a transaction with optional audit entry; operations exposed
  through a generated API client.
- Out: module installation, graph; the web primitives (004b); job schedules, nested operation
  calls and retry back-off (each moved to its first consumer).
- Exit evidence: type tests proving each misuse case fails; an example operation reachable only
  through the generated client.
- Starter: "Implement the 12 Codebase composition primitives with types that reject misuse,
  transactional operations, and a generated API client. See roadmap 001, spec 004."

**004b – web-primitives** · Phase 1 · M · depends on: 004
- Goal: pages are composed from typed page primitives and extension slots.
- In: `slot`, `defineListPage`, `defineFormPage`, `defineDetailPage`; list, form and detail page
  patterns in the design-system starter set; loading, empty, error and no-permission states in
  Arabic and English; type tests for page misuse.
- Out: real screens of reference app #1 (006, 007).
- Exit evidence: an example list, form and detail page built only from page primitives, with
  their states tested in both languages; type tests for each page misuse case.
- Starter: "Implement the Codebase web primitives (`slot`, `defineListPage`, `defineFormPage`,
  `defineDetailPage`) with their page patterns and typed misuse checks. See roadmap 001, spec 004b."

**005 – architecture-checks-verify** · Phase 1 · M · depends on: 004 · Status: In progress (split on 2026-12-09; started by owner exception to FR-007 on 2026-12-09)
- Goal: `codebase verify` produces an evidence report, and the first architecture rules fail the build.
- In: `codebase verify` running typecheck, tests, rules, design-system lint, duplication, and
  security scanning; evidence report format v1; the app's own check list and CI; rules 1, 3 (type
  level), 5, 6, 7, 9, 10 as failing checks, rule 8 in its existing form; template version 4.
- Out: rules 4 and 11, the rule 8 gaps, home-location checks and verify on the toolkit (005b);
  graph-based checks (011) and drift check (010); `--affected` (012).
- Exit evidence: one seeded violation per rule in scope, each failing the build.
- Starter: "Turn Codebase architecture rules 1, 3, 5, 6, 7, 9 and 10 into failing checks and build
  `codebase verify` with an evidence report. See roadmap 001, spec 005."

**005b – rule-checks-toolkit-verify** · Phase 1 · M · depends on: 005 · Status: Ready (planned and tasked on 2026-12-10; implementation waits for 005 Done, FR-007)
- Goal: the remaining architecture rules fail the build, and the toolkit itself can be verified.
- In: rule 4's static guard and rule 11 as failing checks (rule 4's isolation test is 006's, listed
  as not built until then); rule 8 without its known gaps (design-system lint 0.3.0);
  home-location checks for the 12 primitives; `codebase verify` on the toolkit repository;
  template version 5.
- Out: the per-endpoint isolation test (006); graph checks (011); drift (010).
- Exit evidence: one seeded violation per rule added, each failing the build; a verify report of
  the toolkit. The bootstrap evidence clause stays in force until 005b is Done.
- Starter: "Add rule checks 4, 8 and 11, home-location checks and verify on the toolkit. See
  roadmap 001, spec 005b."

**006 – ref-app-identity-tenancy** · Phase 1 · M · depends on: 004b · Status: Planned (specified, planned and tasked on 2026-12-10; D3 resolved the same day; implementation waits for 004b Done, FR-007)
- Goal: the identity and tenancy half of reference app #1, built by hand with the primitives.
- In: users, organizations, memberships with owner/member roles, invitations (create, accept,
  revoke, expire), email notifications; sign-up, invite, and accept flows; permission matrix;
  isolation and invitation tests; RTL/English screens.
- Out: projects, tasks, audit log screens (007); module packaging (009).
- Resolves: D3 auth approach.
- Exit evidence: flows 1–3 pass end to end; isolation and invitation test groups pass.
- Starter: "Build the identity and tenancy part of reference app #1 (team task manager): sign-up,
  organizations, owner/member roles, email invitations. See roadmap 001, spec 006."

**007 – ref-app-tasks-audit** · Phase 1 · M · depends on: 006
- Goal: complete reference app #1 with projects, tasks, and audit log.
- In: projects (create, archive), tasks (create, edit, assign, statuses todo/doing/done, due
  date), audit entries for every state change, audit log view for owners; remaining required tests.
- Out: module packaging.
- Exit evidence: all 7 core flows and all required test groups pass (contributes to G1).
- Starter: "Complete reference app #1 with projects, tasks, status transitions and an
  owner-only audit log, with all required tests. See roadmap 001, spec 007."

**008 – module-contract-catalog** · Phase 2 · S · depends on: G1
- Goal: a module has a defined folder layout and manifest, and the catalog can list and inspect
  modules.
- In: manifest fields (identity, profiles, requires, conflicts, config schema, owns, provides,
  extension points, tests, upgrade notes, license, source); single public entry per module;
  install-eligibility rules; `codebase catalog` and `codebase inspect`.
- Out: extracting real modules (009); installing (010).
- Exit evidence: manifest validation rejects each incomplete or invalid case; catalog and inspect
  produce `--json` output.
- Starter: "Define the Codebase module contract (folder layout, typed manifest, public entry,
  install eligibility rules) and the `catalog` and `inspect` commands. See roadmap 001, spec 008."

**009 – core-modules-extraction** · Phase 2 · M · depends on: 008
- Goal: extract the 6 core modules from reference app #1.
- In: `auth`, `organizations`, `members-roles`, `invitations`, `audit-log`,
  `notifications-email`, each with manifest, own tests, README, and extension points used by
  app #1; app #1 recomposed from them.
- Out: new modules beyond these 6.
- Exit evidence: app #1 test suite passes unchanged on the extracted modules.
- Starter: "Extract the 6 core Codebase modules from reference app #1 and recompose app #1 from
  them with its tests unchanged. See roadmap 001, spec 009."

**010 – plan-apply-provenance** · Phase 2 · M · depends on: 009
- Goal: modules install into any app through plan then apply, with provenance and drift
  detection.
- In: `codebase plan` (files, migrations, config, conflicts); `codebase apply` (copy-in, provenance
  record of module, version, file hashes; regenerated client); `codebase verify --drift` (rule 12).
- Out: automatic upgrades and merges (post-v1).
- Exit evidence: G2 install, rejection, and drift criteria pass.
- Starter: "Build `codebase plan` and `codebase apply` for copy-in module installation with
  recorded provenance, plus `verify --drift`. See roadmap 001, spec 010."

**011 – code-graph** · Phase 3 · M · depends on: G2
- Goal: a generated code graph gives agents a small, correct subgraph.
- In: nodes and edges from manifests and code; regeneration on every verification; queries
  `context`, `impact`, `where`, `slots`, `check`; graph checks for rules 2 and 3.
- Out: catalog graph across module versions (post-v1).
- Resolves: D6 Crystal integration point.
- Exit evidence: G3 graph criteria pass on app #1.
- Starter: "Build the Codebase code graph generated on every verify, with context, impact,
  where, slots and check queries. See roadmap 001, spec 011."

**012 – agent-workflow** · Phase 3 · S · depends on: 011
- Goal: agents follow the 6-step workflow end to end with evidence.
- In: task contract format; `codebase verify --affected`; final evidence report; one-page agent
  guidance file; change-size cap; audit that every command is non-interactive, `--json`, and
  deterministic; pilot of at least 3 agent tasks on app #1.
- Out: MCP server (post-v1).
- Exit evidence: G3 agent criteria pass.
- Starter: "Define the Codebase agent workflow: task contract, `verify --affected`, evidence
  report, one-page agent guide, and run 3 pilot agent tasks. See roadmap 001, spec 012."

**013 – reference-app-2** · Phase 4 · M · depends on: G3
- Goal: build app #2 with Codebase through coding agents.
- In: chosen domain; the 5 reused modules unchanged except config and extension points;
  app-specific logic only through primitives.
- Resolves: D4 app #2 domain, chosen outside the benchmark task domains (spec 002 FR-006).
- Exit evidence: app #2 core flows pass; module folders differ only at extension points.
- Starter: "Build reference app #2 with Codebase, reusing auth, organizations, members-roles,
  invitations and audit-log unchanged. See roadmap 001, spec 013."

**014 – benchmark-evaluation** · Phase 4 · S · depends on: 013, 002
- Goal: run the benchmark with Codebase, compare to baseline, and decide.
- In: second-round runs with swapped assignment; comparison report against all v1 targets; Gate 4
  decision; re-estimate of the speed and quality models.
- Method: follows section 10 "Phase 4 comparison" of `benchmark/protocol.md` (defined by spec 002);
  the same `bench` kit runs with `--condition codebase`.
- Open point: Gate 4 must state whether both agents (Claude Code and Codex) or one must meet the
  targets; results are reported per agent and never pooled.
- Exit evidence: G4 decision recorded in the Gate Log with data.
- Starter: "Run the 10-task benchmark with Codebase, compare against the 002 baseline, record the
  Gate 4 decision and re-estimate the speed and quality models. See roadmap 001, spec 014."

### Traceability Matrix

| v1 scope item / rule / command | Owning spec |
| --- | --- |
| Benchmark baseline | 002 |
| `web-business` profile shell, CI, container delivery | 003 |
| Design system consumed as packages | 003 |
| `codebase new` | 003 |
| 12 composition primitives and their types: the 8 server-side primitives | 004 |
| 12 composition primitives and their types: `slot` and the 3 page primitives | 004b |
| Generated API client (rule 5 groundwork) | 004 |
| Rules 1, 3 (type), 5, 6, 7, 9, 10; rule 8 in its existing form | 005 |
| Rules 4, 11; rule 8 gaps; home-location checks; verify on the toolkit | 005b |
| `codebase verify` + evidence report | 005 |
| Reference app #1: identity, tenancy, invitations, email | 006 |
| Reference app #1: projects, tasks, audit log | 007 |
| Module contract and manifest | 008 |
| `codebase catalog`, `codebase inspect` | 008 |
| Core modules: auth, organizations, members-roles, invitations, audit-log, notifications-email | 009 |
| `codebase plan`, `codebase apply` | 010 |
| Copy-in installation with provenance | 010 |
| Rule 12, `verify --drift` | 010 |
| Code graph, `codebase graph` queries | 011 |
| Rules 2, 3 (graph checks) | 011 |
| `verify --affected`, agent workflow, agent guide | 012 |
| `--json` and determinism across all commands | 012 (audit; each command spec delivers its own) |
| Reference app #2 | 013 |
| Benchmark comparison and Gate 4 decision | 014 |

### Decision Register

| ID | Decision | Owning spec | Decide before | Constitution amendment if changed | Status |
| --- | --- | --- | --- | --- | --- |
| D1 | Workspace tooling: pnpm workspaces vs Nx | 003 | Planning of 003 | Yes (stack table) | Resolved (spec 003, 2026-12-08): pnpm workspaces + dependency-cruiser |
| D2 | Confirm React + Vite SPA for v1, Next.js later | 003 | Planning of 003 | Only if changed | Resolved (spec 003, 2026-12-08): React + Vite SPA; Next.js later as a separate profile |
| D3 | Auth: library-based sessions vs external provider | 006 | Planning of 006 | No | Resolved (spec 006, 2026-12-10): sessions in the app's own database, with the app's own session code on Node's standard library (following the Lucia guide); no external provider |
| D4 | App #2 domain (client app vs delivery admin); MUST differ from every benchmark task domain listed in the 002 baseline report | 013 | Start of Phase 4 | No | Open |
| D5 | Design system location: same monorepo vs own repo | 003 | Planning of 003 | Clarification (P4, constitution v1.2.0) | Resolved (spec 003, 2026-12-08): toolkit repository |
| D6 | Crystal reads graph storage directly vs via CLI `--json` | 011 | Planning of 011 | No | Open |
| D7 | Weekly hours for Codebase (sets calendar) | 001 | Before the 002 baseline runs (T053) | No | Open |

### Post-v1 Backlog (not startable before G4 passes)

In order: upgrade engine (three-way merges), MCP server wrapping the CLI, mobile (Expo) profile.
Also deferred: SQLite profile, catalog graph across versions, hosted registry and public packages,
licensing, billing/payments and complex workflow modules. Building the design system stays a
separate project.

### Key Entities

- **Phase**: a stage of v1 with a goal, an ordered set of child specs, an effort estimate, and
  exactly one gate.
- **Gate**: yes/no criteria with evidence, recorded with result, date, and evidence links.
- **Child Spec**: one catalog entry, implemented by its own spec folder; has dependencies,
  decisions, exit evidence, and status.
- **Decision**: an open question with owning spec, deadline, outcome, and amendment flag.
- **Metric**: one of the benchmark measures, with baseline value, target, and measured value.

### Gate Log

| Gate | Result | Date | Evidence |
| --- | --- | --- | --- |
| G0 | — | — | — |
| G1 | — | — | — |
| G2 | — | — | — |
| G3 | — | — | — |
| G4 | — | — | — |

### Revision Log

| Date | Change |
| --- | --- |
| 2026-10-02 | Initial roadmap: 5 phases, 13 child specs (002–014), 7 decisions |
| 2026-10-02 | 002 specified: baseline uses Claude Code and Codex, 1 run per task each (20 runs); Phase 0 estimate 3–5 → 7–10 days |
| 2026-10-16 | D4 constrained: app #2 domain must differ from the benchmark task domains (002 FR-006 reversed the dependency); constitution amended to v1.1.0 (bootstrap evidence until spec 005) |
| 2026-10-18 | 002 in progress: benchmark kit built and tested (34 unit, 9 end-to-end tests); metric fix for fragment edits; 46/68 tasks done; remaining work needs operator setup (T063, T064) and the task set (T024–T036) |
| 2026-10-18 | 002 readiness: spend cap enforced (`bench budget`); agent login and agent toolchain checked by `check-env.sh`; runbook `readiness.md` and intake template added; remaining Phase 0 work re-estimated at 9–12.5 engineer-days (over the 7–10 day estimate; re-estimate after the first reference app); D7 now needed before the baseline runs |
| 2026-10-19 | 002 task set: the owner kept the draft intake and the 10 task contracts (T070, T024–T026 done); 002 FR-002 relaxed to real *or representative* tasks, labeled as such in the baseline report (T01–T03 from real projects, T04–T10 representative); reference apps R1 (`S1-backoffice`) and R2 (`S2-workflow`) built as reproducible seed bundles, with the T01 and T02 acceptance checks validated through the harness (T027, T028 done) |
| 2026-12-08 | 002 status review after seven weeks without changes: operator setup (T063, T064, T069, T071) still open; tasks T075–T081 added for work the task list missed (two-phase check for data saved before a change, acceptance helpers, harness tests, image digests, the kit-copy decision, fixing a check after the freeze, these record updates); seed variants for T04–T10 and the reference patches for T08–T10 built (T030); owner decisions: default answers to the open check-design questions, the T03 and T09 contract wording, and keeping the pinned agent CLI versions (Claude Code 2.1.220, Codex 0.80.0) so results stay comparable; spec 002 completion work started: the agent is finishing every non-operator task (reference app R3, seed suites, acceptance checks T03–T10, T076, T079–T081), and `bench` now runs in a WSL copy of the kit synced from the Windows tree (T079) |
| 2026-12-08 | Phase 0 re-estimate owed after T027: no hours are logged in the 002 effort log yet, so logged hours cannot be compared with the estimate until the operator logs them (T071). Remaining Phase 0 work, from the open tasks: operator setup and smoke runs (T063, T064, T069, T021, T048) 0.5–1 engineer-day; spend cap, baseline runs, reviews, report and G0 (T074, T052–T056, T062) 3–3.5 engineer-days; total 3.5–4.5 engineer-days of operator work. The remaining task-set work (T029, T031–T034, T076, T079–T081 and the validation half of T036) is being completed by the agent and is not counted as operator effort. Whether 002 stays within size M (SC-003) can be checked only once hours are logged |
| 2026-12-08 | 003 started before G0 by owner decision (exception to FR-008, clause added): specification and planning first; the owner lifted the implementation block the same day, so 003 implementation may start while G0 stays open in the Gate Log. D1, D2 and D5 resolved (all option A); 003 exit evidence for CI reworded (local CI command until a repository exists); constitution amended to v1.2.0 (design-system starter set, stack table notes, screen states that can occur). 003 status: Ready (spec, plan and tasks present) |
| 2026-12-08 | 004 specified, planned and tasked while 003 awaited its owner tasks (T041, T055, T056). The owner then recorded an exception to FR-007: 004 implementation may start before 003 is Done; 003's owner tasks stay open. 004 split (FR-011): 004 keeps the 8 server-side primitives and the generated client, with job schedules, nested operation calls and retry back-off moved to their first consumer; new spec 004b (web primitives, size M, depends on 004) takes `slot` and the 3 page primitives; 006 now depends on 004b. Phase 1 estimate 3–4 → 4–5 weeks; the phase estimates now sum to 9–12 weeks against the 8–11 target, inside SC-007's +25% tolerance (SC-007 unchanged). 004 status: In progress |
| 2026-12-08 | 004b specified, planned and tasked (owner answers: example pages in the toolkit fixture only; explicit form fields). Proposal P3 of 004 settled without a constitution change: the UI constraints already list page patterns in the starter set. The owner recorded an exception to FR-007: 004b implementation may start before 004 is Done (004's owner task T062, hours, stays open). 004b status: In progress |
| 2026-12-09 | 005 specified and researched; research put it at 12 to 14 engineer-days against size M. Owner decision: split (FR-011). 005 keeps `codebase verify`, the evidence report, the app's check list and CI, rules 1, 3 (type), 5, 6, 7, 9, 10 and rule 8 as it is (template version 4); new spec 005b (size M, depends on 005) takes rules 4 and 11, the rule 8 gaps, home-location checks and verify on the toolkit (template version 5). Costs accepted: a second template release; the bootstrap evidence clause stays until 005b is Done (a constitution amendment is proposed in 005, not applied). Phase 1 estimate 4–5 → 5–6 weeks; the phase estimates now sum to 10–13 weeks against the 8–11 target, still inside SC-007's +25% tolerance. G1 needs both 005 and 005b. 005 status: Ready; 005b status: Specified |
| 2026-12-09 | 005 planned and tasked (57, then 60 tasks; estimate 7.55 engineer-days, inside M). Constitution amended to v1.3.0 at the owner's decision: `codebase verify` runs the rules that have a check and lists the others as not built yet; the bootstrap evidence clause ends when 005b is Done; the code graph on every verify starts with 011; `--affected` is required from 012 (a full verify until then); a command's run details are excluded from the determinism rule |
| 2026-12-09 | Second analysis of 005 (0 critical, 0 high, 4 medium, 5 low): fixes applied to 005's documents at the owner's decision; still 60 tasks. 005's starter text corrected to the rules it keeps after the split. Constitution v1.3.1 (PATCH, wording only): the Principle V rationale names specs 002–005b. The v1 Spec sentence "runs all twelve" is left as it is (owner decision); the constitution wins where they differ |
| 2026-12-09 | Third analysis of 005 (0 critical, 1 high, 5 medium, 7 low): fixes applied to 005's documents at the owner's decision; still 60 tasks. The check list stays valid while 005 is built (rules without a check yet are marked not built, owned by 005; the released template version 4 has no such mark); CI and verify keep the fixed port 3100, one run per machine at a time. Fourth analysis: 0 critical, 0 high, 0 medium, 7 low, not applied. 005 stays Ready; implementation still waits for 004 (FR-007) |
| 2026-12-09 | The owner recorded an exception to FR-007: 005 implementation may start before 004 is Done (004's owner task T062, hours, stays open). The 7 low findings of the fourth analysis are applied as wording edits. 005 status: In progress |
| 2026-12-12 | The project is renamed Joistkit (packages `@joistkit/*`, CLI `joist`) for open-source publication (owner decision). Constitution v1.3.2 (PATCH, wording only): "Codebase" becomes "Joistkit", `codebase <command>` becomes `joist <command>`. Specs and work-logs keep their original wording as history |
| 2026-12-13 | Constitution v1.4.0 (MINOR, owner decision): the Purpose calls Joistkit an open-source toolkit (was "private"), for publication under the MIT license. No rule or gate changes. Two possible conflicts are proposals only (in the constitution's Sync Impact Report): "public packages, licensing" in Out of v1, and the AGENTS.md one-page rule |

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of v1 scope items, all 12 architecture rules, and all 7 CLI commands are owned
  by exactly one child spec; 0 out-of-v1 items are owned by a v1 spec.
- **SC-002**: Each child spec can be started using only its catalog entry, the constitution, and
  the two source documents, with no additional scoping session needed.
- **SC-003**: No child spec is estimated above 2 engineer-weeks; any that grows beyond it during
  planning is split before implementation.
- **SC-004**: 100% of gate criteria are answerable yes/no from recorded evidence.
- **SC-005**: Every phase transition has a Gate Log entry recorded before the next phase's first
  spec starts.
- **SC-006**: All 7 open decisions are resolved no later than their "decide before" point, with
  none blocking a spec that was otherwise ready.
- **SC-007**: Phases 1–4 finish within 8–11 engineer-weeks (tolerance +25% before re-planning is
  required).
- **SC-008**: At Gate 4, the go/no-go decision is made from measured benchmark data against all
  six v1 targets, not from estimates.

## Assumptions

- The phase split (0 baseline, 1 foundation + app #1, 2 modules + install, 3 graph + agent
  workflow, 4 app #2 + proof) is inferred from the source spec's text, because its embedded
  roadmap diagram was not available. Phase boundaries can be changed through a Revision Log entry.
- One owner executes the specs mostly in sequence; parallel work is limited to 005 (then 005b) and 004b.
- Effort is tracked in engineer-weeks; the source impact document suggests 6–9 months part-time
  for the pilot. Calendar dates are set once D7 is decided.
- Reference app #1 is built by hand with the primitives before modules are extracted, as the
  constitution requires contracts to come from a real app.
- Specs are numbered sequentially, so they are created in catalog order to keep the reserved
  numbers 002–014.
- Product vocabulary (CLI command names, module names, rule numbers) comes from the source spec and
  constitution and is the product's user-facing surface, not an implementation choice.
- The project folder is not yet under version control; status and gate updates are edits to this
  file.
