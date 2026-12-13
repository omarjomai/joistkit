# Feature Specification: Benchmark and Baseline

**Feature Branch**: `002-benchmark-baseline`

**Created**: 2026-10-02

**Status**: Draft

**Input**: User description: "Define the 10-task Codebase benchmark (3 create app, 4 add feature,
3 change feature) and the measurement protocol, then record the baseline using plain coding agents
without Codebase. See roadmap 001, Phase 0."

**Sources**: Roadmap `specs/001-v1-roadmap/spec.md` (Phase 0, catalog entry 002, gate G0);
`Codebase Purpose and Measured Impact.md` (Measurement plan); `Codebase v1 Spec.md` (Goal and
success criteria); constitution v1.0.0 (Principle VII "Measured, Not Felt").

## Context

Codebase claims to make app delivery at least 1.7x faster with fewer issues. The constitution
forbids trusting that claim without measurement. This spec defines the fixed benchmark that will
be used twice: now, **without Codebase** (the baseline), and in Phase 4 (spec 014), **with
Codebase**. Nothing in Phases 1–4 may start until this baseline is recorded (gate G0).

The benchmark must therefore be fair to both conditions: the same tasks, the same acceptance
checks, the same agent setup, the same way of counting.

## User Scenarios & Testing *(mandatory)*

Actors: the **operator** (project owner who runs the benchmark and reviews results), the
**coding agent** (a plain, unmodified agent doing the tasks), and the **reviewer** (the owner,
timing their review of each result).

### User Story 1 - Freeze a fair, realistic task set (Priority: P1)

The operator writes 10 benchmark tasks taken from their real delivery work (3 create app, 4 add
feature, 3 change feature), each with a written task contract and an acceptance check that works
the same way whether or not Codebase was used. Then the set is frozen.

**Why this priority**: Every later measurement depends on these tasks. A biased or vague task set
makes the Gate 4 decision meaningless.

**Independent Test**: Hand any one task contract to someone who has not seen it; they can tell
what "done" means, and its acceptance check runs and reports pass/fail on a correct and an
incorrect solution.

**Acceptance Scenarios**:

1. **Given** the 10 task contracts, **When** the operator reviews the coverage table, **Then**
   the set covers generic capabilities, partly reusable patterns, and domain-specific logic in
   proportions close to the speed model (about 40% / 30% / 30% of total expected effort).
2. **Given** a task's acceptance check, **When** it is run against a seed app that does not yet
   have the feature, **Then** it fails; **When** it is run against a reference solution, **Then**
   it passes.
3. **Given** the set is frozen, **When** anyone changes a task contract or check afterwards,
   **Then** the change is detectable (fingerprint mismatch) and the baseline for that task is
   marked invalid.

---

### User Story 2 - Measure every run the same way (Priority: P1)

The operator follows a written measurement protocol that defines, for each of the 9 metrics,
exactly when measurement starts and stops, what counts, and where the value comes from, so the
same protocol can be re-run in Phase 4 without interpretation.

**Why this priority**: Self-reported speed is unreliable (developers felt 20% faster while being
19% slower). Only a strict protocol makes before/after comparable.

**Independent Test**: Two people applying the protocol to the same recorded run get the same
values for all objective metrics (time, shares, pass/fail, counts, cost).

**Acceptance Scenarios**:

1. **Given** a run where the agent reports done and the acceptance check then fails, **When**
   metrics are recorded, **Then** first-pass success is "no", the clock keeps running until all
   checks pass, and each human intervention after the first "done" is counted as a correction.
2. **Given** a run that exceeds its time box, **When** it is stopped, **Then** it is recorded as
   "not completed" with time equal to the time box, and is kept in the results, not dropped.
3. **Given** a completed run, **When** the operator records it, **Then** the run record holds all
   9 metrics plus the raw evidence (agent transcript, final changes, check outputs, usage and cost
   figures, review notes).

---

### User Story 3 - Record the baseline without Codebase (Priority: P1)

The operator runs all 10 tasks with a plain coding agent (no Codebase modules, guidance, or
checks), using a pinned, recorded agent configuration, and produces a baseline report.

**Why this priority**: This is the deliverable that unlocks gate G0 and Phase 1.

**Independent Test**: The baseline report lists, for each task and each category, all 9 metric
values, and every value links to its run record.

**Acceptance Scenarios**:

1. **Given** the frozen task set and pinned agent configuration, **When** all runs finish,
   **Then** the baseline report shows per-task values, per-category medians, and overall totals.
2. **Given** the baseline report, **When** gate G0 is evaluated, **Then** each G0 criterion in
   roadmap 001 can be answered yes/no from it.

---

### User Story 4 - Make the comparison in Phase 4 trustworthy (Priority: P2)

The protocol specifies how spec 014 will run the same tasks with Codebase, including control
re-runs without Codebase, so that months of agent and model improvements are not mistaken for a
Codebase effect.

**Why this priority**: Phase 4 is months away; plain agents will likely have improved by then. A
baseline that cannot account for that would overstate Codebase's gain.

**Independent Test**: The protocol names which runs happen in Phase 4, under which condition,
and how the comparison handles a changed agent version.

**Acceptance Scenarios**:

1. **Given** Phase 4 starts with a newer agent version than the baseline, **When** the protocol is
   applied, **Then** a randomly chosen half of the tasks is re-run without Codebase on the new
   version and the other half with Codebase, then the assignment is swapped, and the comparison
   uses those same-version results.

### Edge Cases

- **Agent crashes, hits a usage limit, or loses its session**: the run resumes in the same
  session if possible; lost time stays on the clock; a run that cannot resume is restarted once
  and the incident is noted.
- **External outage** (package registry, model service) during a run: paused time is excluded
  from wall-clock and logged with start/end; outages over 30 minutes restart the run.
- **A task turns out ambiguous mid-run**: the contract is not edited during the run. The run is
  completed and flagged; if the ambiguity made the task unfair, the task is replaced and re-run
  before G0 (never after).
- **Forced agent or model update during the baseline** (per agent): that agent's runs on the old
  version are kept only if at least 8 of its 10 tasks were done on one version; otherwise its
  affected runs are repeated on the new version.
- **One agent cannot complete the baseline** (e.g. access lost): G0 is not met; the operator
  either restores access or records an amendment to this spec reducing the baseline to one agent,
  with the reason.
- **Operator gives hints during the run**: any instruction beyond the task contract before the
  first "done" counts as an intervention and is logged; runs with interventions stay in the
  results and are flagged.
- **Acceptance check itself is wrong** (fails a correct solution): the check is fixed, the task
  fingerprint changes, and all runs of that task are re-evaluated against the fixed check.
- **Seed app for add/change tasks fails its own checks**: the seed is repaired before any run
  starts; runs never begin on a broken seed.
- **Real client material**: task contracts must not contain client names, personal data,
  credentials, or proprietary code copied verbatim.

## Requirements *(mandatory)*

### Functional Requirements

**Task set**

- **FR-001**: The benchmark MUST contain exactly 10 tasks: 3 "create app", 4 "add feature", and
  3 "change feature".
- **FR-002**: Every task MUST be derived from, or representative of, the operator's real delivery
  work in the business back-office domain, and confirmed by the operator as work they would
  realistically be asked to do. It MUST be sanitized of client-identifying or confidential
  content. The baseline report states which tasks are taken from a real project and which are
  representative.
- **FR-003**: Every task MUST have a task contract with: ID, category, goal, acceptance criteria
  written as user-observable behavior, starting state (empty folder or named seed snapshot),
  time box, and expected effort mix (generic / partly reusable / domain-specific).
- **FR-004**: Every task MUST have an automated acceptance check that tests observable behavior
  only (user flows, permissions, data rules), so the same check applies with and without Codebase
  regardless of code structure.
- **FR-005**: Across the set, the expected effort mix MUST be within ±10 percentage points of
  40% generic / 30% partly reusable / 30% domain-specific.
- **FR-006**: The set MUST NOT reuse the domain of reference app #1 (team task manager). Each task
  contract MUST declare its business domain, and the baseline report MUST list the set's domains. The app #2 domain (roadmap decision D4, made after the set is frozen) MUST then be chosen
  outside that list, so the benchmark never favors work Codebase was built on.
- **FR-007**: The task slots MUST follow this coverage (concrete content is written from real
  work during implementation):

  | Slot | Category | Must exercise |
  | --- | --- | --- |
  | T01 | Create app | Multi-tenant back-office with sign-up, organizations, roles, invitations, audit trail, and one domain entity with list/detail/form screens |
  | T02 | Create app | Order or request workflow with a state machine, role-based permissions, and email notifications |
  | T03 | Create app | Catalog-style admin with search, filters, bulk actions, and Arabic (RTL) and English screens |
  | T04 | Add feature | Add email invitations with expiry and revocation to an existing multi-tenant app |
  | T05 | Add feature | Add an audit trail recording every state change, viewable by owners only |
  | T06 | Add feature | Add a new domain entity end to end (data, rules, permissions, list/detail/form screens) |
  | T07 | Add feature | Add a scheduled background job with a user-visible result (e.g. daily summary or expiry sweep) |
  | T08 | Change feature | Change a permission rule so a role gains or loses an action across server and screens |
  | T09 | Change feature | Change a workflow (add a state and a transition rule) including existing data |
  | T10 | Change feature | Change a field's validation and meaning across data, rules, forms, and lists |

- **FR-008**: Add-feature and change-feature tasks MUST start from a seed snapshot. Each seed MUST
  pass its own acceptance check before any run. In each condition, the seed MUST be a
  functionally equivalent app built in that condition (proven by passing the same acceptance
  checks).
- **FR-009**: Once frozen, the task set MUST carry a version and a fingerprint of every contract,
  check, and seed, recorded in the baseline report.

**Agent setup**

- **FR-010**: Baseline runs MUST use a plain coding agent with no Codebase modules, commands,
  guidance file, or checks; only the agent's defaults and publicly available project generators.
- **FR-011**: The agent configuration MUST be pinned and recorded per run: agent product and
  version, model, settings that affect behavior, and machine. The baseline MUST be recorded with
  **two agents, Claude Code and Codex**, each running all 10 tasks on its own pinned configuration. Results MUST be kept and reported per agent and
  never pooled across agents.
- **FR-012**: Every run MUST receive the same inputs: the task contract, the stack profile
  description from the constitution, and the starting state; nothing else.

**Measurement protocol**

- **FR-013**: The protocol MUST define each of the 9 metrics as follows:

  | Metric | Definition |
  | --- | --- |
  | Time to working feature | Wall-clock from handing the contract to the agent until the acceptance check and the common check set both pass, minus logged outage pauses |
  | Agent-written share | Changed lines written by the agent, divided by all changed lines; lines produced by generators or copied modules are excluded from the agent-written count |
  | First-pass success | Yes only if, at the agent's first "done" report, the acceptance check and the common check set pass |
  | Human corrections | Count of human interventions after the first "done" report (manual edits or corrective instructions to the agent) |
  | Rework | Lines changed more than once within the run (written, then rewritten before completion), including lines changed during corrections |
  | Duplicated blocks | Duplicated blocks above a fixed threshold per 1,000 changed lines, measured by the same detector and threshold in both conditions |
  | Security findings | High and medium static security findings per 1,000 changed lines, same scanner and rule set in both conditions |
  | Review time | Minutes the reviewer spends reviewing the final change with a fixed review checklist, plus the number of issues found by category |
  | Cost | Tokens consumed and money spent by the agent for the run |

- **FR-014**: The "common check set" used for first-pass success MUST be condition-neutral:
  install from the committed lockfile, typecheck, the project's own tests, the task's acceptance
  check, and no new high-severity security finding. Codebase-specific architecture checks MUST NOT be part of it (they are reported
  separately in Phase 4).
- **FR-015**: Each category MUST have a time box (create app 8 hours, add feature 3 hours, change
  feature 2 hours). Runs exceeding it MUST be recorded as not completed with time equal to the
  time box, and MUST stay in the results.
- **FR-016**: Task execution order MUST be randomized and recorded before the first run.
- **FR-017**: Each task MUST be run **once per agent** (20 baseline runs in total: 10 tasks × 2
  agents). The execution order MUST be randomized separately for each agent.
- **FR-018**: Each run MUST produce a run record containing all 9 metrics, flags (interventions,
  outages, restarts, time-box exceeded), and links to raw evidence: agent transcript, final
  change set, check outputs, usage/cost data, and review notes.
- **FR-019**: Reviews MUST use one fixed review checklist (correctness, security, permissions and
  tenant isolation, duplication, consistency, maintainability) and record issues by these
  categories.

**Phase 4 comparison design (executed by spec 014, defined here)**

- **FR-020**: The protocol MUST define the Phase 4 run plan, applied to each baseline agent
  separately: the same 10 tasks with Codebase; if
  the agent version differs from the baseline, a randomly chosen half re-run without Codebase on
  the new version and the other half with Codebase, then the assignment swapped on a second round.
- **FR-021**: The protocol MUST define how results are compared: per-category medians and overall
  totals, speed-up as baseline time divided by Codebase time, and each v1 target from the
  constitution evaluated against same-version results when available. Each agent MUST be
  compared only against its own baseline, and results MUST be reported per agent.

**Baseline report**

- **FR-022**: The baseline report MUST include: task set version and fingerprints, agent
  configuration, execution order, per-run records, per-task values, per-category medians, overall
  totals, all flags and incidents, and the G0 checklist with evidence links.
- **FR-023**: Raw evidence MUST be kept for the whole of v1 (until the Gate 4 decision is
  recorded).

### Key Entities

- **Benchmark Task**: one of the 10 tasks; ID, category, task contract, acceptance check, starting
  state, time box, effort mix, fingerprint.
- **Seed Snapshot**: the frozen starting app for an add/change task, per condition; must pass its
  own acceptance check.
- **Agent Configuration**: agent product (Claude Code or Codex), version, model,
  behavior-relevant settings, machine.
- **Run**: one execution of one task under one condition and agent configuration; holds timings,
  9 metric values, flags, and evidence links.
- **Review**: the timed review of a run's final change with issues by category.
- **Baseline Report**: aggregation of all baseline runs plus task set version and G0 evidence.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 10 of 10 tasks are frozen, each with a contract and an acceptance check that fails on
  its seed (or empty start) and passes on a reference solution.
- **SC-002**: All 20 baseline runs (10 tasks × 2 agents) are recorded with all 9 metrics (not-completed runs
  included with their time-box value), and every value links to evidence.
- **SC-003**: Two independent applications of the protocol to the same recorded run produce
  identical values for time, shares, first-pass success, corrections, duplication, security
  findings, and cost.
- **SC-004**: The task set's expected effort mix is within ±10 points of 40/30/30.
- **SC-005**: Someone other than the operator could re-run any task in Phase 4 using only the
  benchmark documents, the frozen seeds, and the recorded agent configuration.
- **SC-006**: Gate G0 in roadmap 001 is answered yes/no for every criterion directly from the
  baseline report, and the result is recorded in the roadmap's Gate Log.
- **SC-007**: The whole spec (authoring, freezing, running, reporting) is completed within the
  updated Phase 0 estimate of 7–10 days in roadmap 001.

## Assumptions

- The operator is also the reviewer; review times are comparable because the same person reviews
  in both conditions using the same checklist.
- The stack used by the plain agent is the same stack profile defined in the constitution, so
  the comparison isolates Codebase rather than a stack change.
- Reference solutions for acceptance-check validation may be built by the operator with any
  method; they are not part of the measured runs.
- Seeds for add/change tasks in the baseline condition are frozen from accepted outputs of the
  create-app runs or built directly by the operator; the Codebase-condition seeds are produced in
  Phase 4.
- "Rework" is measured within each run, because the source definition (lines changed again within
  3 weeks) cannot be applied to isolated benchmark tasks; this deviation is stated in the report.
- Time boxes (8h / 3h / 2h) are defaults sized to the expected effort of each category and can be
  adjusted only before the set is frozen.
- With one run per task, run-to-run variation of an agent is not measured; each per-task value
  is a single observation. Comparisons rely on per-category medians and overall totals, and the
  report states this limitation.
- Both agents receive identical inputs and the same stack profile; neither gets agent-specific
  tuning beyond its defaults.
- Medium-severity security findings are counted for trend analysis; only high-severity findings
  affect first-pass success.
