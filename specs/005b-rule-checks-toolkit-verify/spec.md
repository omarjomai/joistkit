# Feature Specification: Remaining Rule Checks and Verify on the Toolkit

**Feature Branch**: `005b-rule-checks-toolkit-verify`

**Created**: 2026-12-09

**Status**: Ready (plan and tasks written on 2026-12-10; owner answers and the fixes of two analyses
applied the same day). Implementation waits until 005 is Done (roadmap rule FR-007; owner answer of 2026-12-10,
no exception).

**Input**: Owner decision of 2026-12-09 to split spec 005: "rules 4, 8, 11, location checks and
toolkit verify go to a new 005b; record the second template release and that the manual evidence
clause stays until 005b."

**Sources**:
- Roadmap `specs/001-v1-roadmap/spec.md`: Phase 1, catalog entry 005b, gate G1.
- Spec 005 (`specs/005-architecture-checks-verify/spec.md`) as trimmed on 2026-12-09: the
  requirements marked "Moved to spec 005b" (its FR-008, FR-012 gaps, FR-015, FR-016, FR-026, User
  Stories 4 to 6, SC-010) are specified here.
- Plan research of 2026-12-09 in `specs/005-architecture-checks-verify/`: `research.md` sections
  R3 (rule 4), R4 (rule 8), R6 (rule 11), R2 (home locations) and R8 (toolkit verify), with the
  full reports in `research-raw.json` and the prototypes in `prototypes/`.
- `.specify/memory/constitution.md` v1.3.1: Principles I, II, IV and V (bootstrap evidence
  clause), the UI constraints and the architecture rules table (rules 4, 8, 11).

## Clarifications

### Session 2026-12-09 (owner answers given for spec 005 before the split, all option a)

- Q: In what form is rule 4 a failing check? → A: a check that needs no running app; the
  per-endpoint isolation test stays with spec 006 (FR-001).
- Q: Rule 4's limits? → A: accepted. One deliberate trick (a table passed through `unknown` and a
  cast) and SQL text built at run time are not seen; spec 006's isolation test is the run-time
  proof. No extra ban on casts (FR-001).
- Q: Stricter typing for server source? → A: yes, the lint rules against unsafe use of `any` are
  switched on for server source, so a table cannot hide behind `any` (FR-002).
- Q: Where do rule 8's rules live? → A: in the design-system lint package, released as 0.3.0
  (FR-005).
- Q: Rule 8 scope details? → A: as researched: test files under web source are out of scope;
  `dir="auto"` is allowed; named colors pass (recorded as a limit); in hand-written styles every
  length other than 0 and 1px fails; `index.html` is not covered (FR-004).
- Q: Rule 11 engine? → A: an in-process PostgreSQL on the PostgreSQL 17 line (PGlite), accepted as
  a dev dependency of every app (FR-007).
- Q: Does rule 11 also fail on drift that is not a constraint? → A: yes (FR-008).
- Q: Proof of toolkit verify? → A: unit tests on a small fixture plus one recorded run (FR-014).
- Q: How do toolkit changes carry their report? → A: the Markdown summary is pasted into the
  spec's evidence file (FR-013).
- Q: Does verify also check the toolkit repository? → A: yes (FR-011).

### Session 2026-12-10 (owner answers after planning, all option a)

- Q: Do 005b's changes edit the contracts of 003 and 005 in place, or supersede them (plan Q1)?
  → A: edit them in place, in the change that alters what they describe.
- Q: A rule's row reads "passed" when its check failed only for other reasons (005 review finding
  4, OQ1). Change it? → A: yes: a rule row that was never actually checked reads "could not run"
  (FR-019).
- Q: Prove the app runner's Ctrl-C and signal handling on Windows (OQ2)? → A: yes, with a
  Windows test; if Windows cannot be driven that way from a test, the limit is recorded with the
  evidence (FR-020).
- Q: 005's two other follow-ups (a list-integrity note, the double report of a silencing marker)?
  → A: they stay for later; not in 005b.
- Q: Start implementation before 005 is Done? → A: no; implementation waits until 005 is Done.
- Q: The constitution's rules table names rule 4's enforcer "per-module integration test template"
  (spec 006), and Principle V says a check a later spec adds is listed as not built yet. Should the
  report show rule 4 wholly "passed" from this spec's lint check (second analysis, finding C1)?
  → A: no. Rule 4 is split the way rule 3 is: "static guard" (this spec's check, reported like any
  checked rule) and "isolation test" (not built yet, spec 006). The report lists 4 entries as not
  built yet (FR-015, SC-002).

## Dependency Status

005b depends on 005. 005 creates `codebase verify`, the evidence report, the app's check list and
CI runner, the vendored check package and template version 4. 005b adds checks to all of these and
does not change how they work. 005 is built (all its agent tasks were done on 2026-12-10) and stays
In progress until its owner tasks T056 and T057 are done. Nothing in 005b is built yet.

- The research for these checks is done (see Sources). The plan for 005b re-checks its figures
  against 005 as built.
- Nothing here changes spec 002's benchmark kit.
- The constitution's bootstrap evidence clause stays in force until 005b is Done (FR-015).

This spec owns none of the decisions in the roadmap's Decision Register (D1–D7).

## User Scenarios & Testing *(mandatory)*

The users are the same as in 005: coding agents, the project owner, and the app's own CI. After
005, an app's report still shows rules 4 and 11 and the home-location checks as "not built yet",
rule 8 has known gaps, and the toolkit itself cannot be verified. This spec closes those four gaps.

### User Story 1 - Tenant tables only through the scoped access (Priority: P1)

An agent writes an operation that reads a tenant-scoped table through the raw transaction instead
of the organization-scoped access. Verify and the app's CI fail, naming rule 4, the file and the
line, without running the app.

**Why this priority**: Rule 4 guards tenant isolation, the worst kind of defect in a business app,
and gate G1 requires it with a seeded violation.

**Independent Test**: In a new app with a tenant-scoped entity, plant a raw read and a raw write of
its table: each fails the lint check as rule 4. The same access through the scoped access passes.

**Acceptance Scenarios**:

1. **Given** module code that reaches a tenant-scoped table through the raw transaction, **When**
   verify runs, **Then** rule 4 fails at that line.
2. **Given** the same query through the organization-scoped access, **When** verify runs, **Then**
   rule 4 passes.
3. **Given** a legitimate exception recorded in the app's lint configuration with a reason,
   **When** verify runs, **Then** the excepted file passes and the report still shows rule 4's
   static guard as checked.
4. **Given** an exception written by hand in the lint configuration, without the reason the
   exception entry requires, **When** verify runs, **Then** the lint check fails at that entry.

---

### User Story 2 - Declared invariants exist in the database (Priority: P1)

An agent adds a unique field to an entity and forgets to generate the migration, or edits a
migration and drops a constraint. Verify and the app's CI fail, naming rule 11, the entity and the
field.

**Why this priority**: An invariant that exists only in application code is lost the first time
data is written another way; gate G1 requires rule 11 with a seeded violation.

**Independent Test**: In a new app, add a unique field without generating a migration: the check
fails. Generate it: the check passes. Then remove the constraint from the migration by hand: the
check fails again.

**Acceptance Scenarios**:

1. **Given** an entity constraint with no migration that creates it, **When** verify runs, **Then**
   rule 11 fails, naming the entity and the field.
2. **Given** a migration edited to drop a declared constraint, **When** verify runs, **Then** rule
   11 fails.
3. **Given** entities and migrations that agree, **When** verify runs, **Then** rule 11 passes, on
   a machine without Docker too.

---

### User Story 3 - Design-system rule without known gaps (Priority: P2)

Colors, arbitrary values and physical directions written in style objects or style sheets, and
forms the existing lint does not recognise, fail verify and the app's CI as rule 8.

**Why this priority**: The common cases (class names) are already checked since 003; this closes
the gaps 003 recorded.

**Independent Test**: Plant each form of FR-004 in a new app: each fails. The design system's own
components and patterns, the template and the 004b example pages still pass.

**Acceptance Scenarios**:

1. **Given** a hex color, an arbitrary value or a physical direction in a style object or a style
   sheet, **When** verify runs, **Then** rule 8 fails at that place.
2. **Given** a color function or a hand-set text direction in web code, **When** verify runs,
   **Then** rule 8 fails.
3. **Given** a script file of any script extension under web source, **When** it holds a banned
   class name, **Then** rule 8 fails (no extension is left unchecked).

---

### User Story 4 - Primitives stay in their home locations (Priority: P2)

Each of the 12 primitives has one home location in a module. Verify fails when a primitive is used
anywhere else.

**Why this priority**: Constitution Principle II requires it; agents and tools rely on finding a
module's operations, entities and pages in fixed places.

**Independent Test**: In a new app, define an operation inside a page file and an entity inside an
operation file: each fails, naming the primitive, the file and its home location.

**Acceptance Scenarios**:

1. **Given** a primitive used outside its home location, **When** verify runs, **Then** the
   location check fails, naming the primitive, the file and where it belongs.
2. **Given** every primitive in its home location, **When** verify runs, **Then** the location
   check passes.

---

### User Story 5 - Verify the toolkit itself (Priority: P2)

The owner or an agent runs `codebase verify` in the toolkit repository. It runs the toolkit's own
check list and writes the same kind of report, which replaces the hand-written evidence tables.

**Why this priority**: Specs 006 to 013 also change the toolkit. Without this, toolkit changes
cannot carry verify evidence and the bootstrap clause cannot end.

**Independent Test**: Run `codebase verify` in the toolkit's Linux copy: it runs typecheck, the
design-system lint, duplication, the security scan, the unit tests and the end-to-end suite, and
writes a report in the same format as an app's.

**Acceptance Scenarios**:

1. **Given** the toolkit repository with no failing check, **When** verify runs, **Then** it exits
   with success and the report lists every toolkit check with its command and exit status.
2. **Given** a failing test, a duplicated block or a high-severity security finding in toolkit
   code, **When** verify runs, **Then** it exits with "checks failed" and the report names it.
3. **Given** the toolkit report, **When** the owner looks for the rules only an app can break,
   **Then** each is shown as covered by the end-to-end suite's seeded violations.

### Edge Cases

- **Rule 4 is a guard, not a security boundary.** A table deliberately passed through `unknown` and
  a cast, and SQL text built at run time, are not seen (accepted by the owner). The app's README
  and the report say so. The report shows rule 4 in two parts: the static guard (this spec,
  checked) and the isolation test (spec 006, not built yet), so the guard alone never makes rule 4
  read as passed.
- **Rule 4 false positives** (for example a helper typed for any table) have no inline escape; the
  exception goes into the app's lint configuration with a reason. An exception written by hand
  without the reason fails.
- **Rule 8 false positives** (for example the text "Order #1234" read as a hex color, or a prop
  named `dir`): the exception goes into the app's lint configuration.
- **Rule 11 engine is not the production database.** The end-to-end step on the real database
  image stays the proof that migrations run there.
- **Rule 11 without a build.** The check reads the built app; if the build is missing or stale it
  is "could not run", never "passed". Stale means: the newest `.ts` file under `<api-folder>/src`,
  excluding `<api-folder>/src/generated/**`, is newer than the newest `.js` file under
  `<api-folder>/dist`. The generated files are left out because `pnpm gen:api` writes them after it
  builds, from the built app; the generated-file check covers their content.
- **A check that could not check every file.** When a check reports that it could not read a file
  (for example a lint parse error, or a test file that failed to load), the rules it owns were not
  checked there; their rows read "could not run", not "passed" (FR-019).
- **Toolkit verify on Windows.** Checks whose tools exist only in the Linux copy are "could not
  run" there; the run that counts as evidence is the one in the Linux copy.
- **Silencing in style sheets.** A disable comment or ignore marker in a style sheet fails, as in
  script files (this completes 005's FR-017 for the file type this spec adds).

## Requirements *(mandatory)*

### Functional Requirements

**Rule 4**

- **FR-001**: Module code MAY reach a tenant-scoped table only through the organization-scoped
  access that 004 provides. Reaching it through the raw transaction MUST fail verify and the app's
  CI as rule 4, found without running the app, with no change to spec 004's package. This check
  is rule 4's static guard; the per-endpoint isolation test that the constitution names as rule
  4's enforcer is spec 006's (FR-015). The known limits (Edge Cases) are stated in the app's README
  and in the report's rule 4 (static guard) row.
- **FR-002**: The lint rules against unsafe use of `any` MUST be switched on for server source, so
  a table cannot be hidden behind `any`.
- **FR-003 (exceptions)**: An exception to rule 4 or rule 8 MUST be an entry in the app's lint
  configuration naming the rule, the files and a reason (the mechanism 005 defines: a configuration
  block in that file); inline comments fail (005 FR-017). A configuration block written by hand
  that switches a rule off without that reason MUST fail verify and the app's CI.

**Rule 8**

- **FR-004**: The design-system lint MUST cover all web app source of every script extension and
  its style sheets, and catch, in class names, strings, style objects and style sheets: hex colors
  and color functions; arbitrary values and arbitrary properties; physical directions, including
  corners, floats and clears; and a hand-set text direction (`dir="auto"` is allowed). Test files
  under web source are out of scope. Named colors and the app's `index.html` are recorded as not
  covered. In hand-written styles every length other than 0 and 1px fails.
- **FR-005**: These rules MUST be named rules in the design-system lint package, released as
  design-system starter version 0.3.0. The design system's own components and patterns, the
  template and the 004b example pages MUST pass, with any needed exception recorded in
  configuration (for example the template file that sets the document direction from the language).
- **FR-006**: The rule 8 lint and 005's lint rules MUST stay active together on the same files.

**Rule 11**

- **FR-007**: Every invariant an entity declares (required field, unique field, reference to
  another entity, the organization column of a tenant table) MUST exist as a database constraint.
  Verify and the app's CI MUST fail as rule 11 when the app's migrations do not create every
  declared constraint. The check MUST run without Docker, by applying the migrations to an
  in-process database of the same major version as the app's database. A finding MUST name the
  entity and the field where the finding concerns one; otherwise it names the table, and the
  migration file where there is one.
- **FR-008**: The rule 11 check MUST also fail when a migration is missing for a schema change that
  is not a constraint (for example a changed default or column type).
- **FR-009**: This executable check replaces the "migration checklist" of the constitution's rule
  table (proposal P1).

**Home locations**

- **FR-010**: Each primitive MUST be used only in its home location, as recorded in specs 004 and
  004b: `defineApp` in `apps/api/src/app.ts`; `defineModule` in `server/module.ts`; `defineEntity`
  in `server/schema.ts`; `defineOperation` in `server/operations/<name>.ts`; `can` in
  `server/policies.ts`; `defineEvent` and `on` in `server/events.ts`; `defineJob` in
  `server/jobs/<name>.ts`; the page primitives in `web/pages/<name>.tsx`; `slot` in
  `web/slots.tsx` (or `web/slots.ts`). Verify reports this in its own named row of the rules table
  (`locations`), separate from the numbered rules, whichever check list entry runs it.

**Verify on the toolkit**

- **FR-011**: `codebase verify` MUST also run in the toolkit repository, with the toolkit's own
  check list: typecheck, the design-system lint on the design-system and web-primitives sources and
  the fixture pages, duplication, the security scan, the unit tests (which include the misuse
  catalogs) and the end-to-end suite (which includes the seeded violations of 005 and of this
  spec). The report has the same format as an app's.
- **FR-012**: In the toolkit report, rules that only an app can break (1, 3 to 7, 11) MUST be shown
  as covered by the end-to-end suite. For rules 3 and 4 that is the part this spec's checks cover
  (rule 3 at type level, rule 4's static guard); their other parts are listed as not built yet, as
  in an app's report. The toolkit's check configuration is its own; spec 002's benchmark kit is
  neither changed nor used.
- **FR-013**: A toolkit change carries its report by pasting the report's Markdown summary into
  the spec's evidence file.
- **FR-014**: Toolkit verify is proven by unit tests of the runner on a small fixture folder, plus
  one recorded run on the real toolkit in this spec's evidence.

**Reports, release and evidence**

- **FR-015 (owner answer 9a, 2026-12-10)**: With this spec, an app's report shows rule 4's static
  guard, rule 11 and the home-location checks as checked. Four entries remain "not built yet": rule
  2 (spec 011), the graph half of rule 3 (spec 011), the isolation test of rule 4 (spec 006) and
  rule 12 (spec 010). Rule 4 is reported in two parts, as rule 3 is: the static guard's result never
  stands for the isolation test. If spec 006 landed first (its isolation check is then in the list),
  this spec merges rule 4's two parts into one checked row and three entries remain (research E16). The bootstrap evidence clause of constitution Principle V (v1.3.0)
  stays in force until this spec is Done.
- **FR-016**: New apps get these checks as template version 5 (the second template release caused
  by the split; "version 5" means the next template version: if spec 006 released one first, this
  spec's release takes the number after it, research E16). Apps from version 4 are not upgraded (out of v1); verify still runs on them with
  their own check list.
- **FR-017**: Seeded violations for rule 4 (a raw read, a raw write, and an exception written by
  hand without a reason), rule 8 (one per form of
  FR-004), rule 11 (a missing migration and an edited migration), the location checks (one
  misplaced primitive on each side) and silencing in a style sheet MUST be permanent tests of the
  toolkit, each failing the check that owns it and naming the right rule, and one per check step
  failing the app's CI command, as in 005 FR-027.
- **FR-018**: This spec's own work MUST carry the bootstrap evidence report, plus a verify report
  of a freshly generated app and of the toolkit.
- **FR-019 (owner answer, 2026-12-10)**: A rule's row in the report MUST read "could not run",
  unless it failed, when one of its checks could not check a file (a lint parse error, a test file
  that failed to load), as well as when a check could not run. A test file that failed to load
  makes every row of its check "could not run" unless failed, the rows decided by tagged tests
  included, because the titles and tags in that file cannot be read. A failing finding for another
  rule does not change the row. 005's evidence-report contract is edited in place to match.
- **FR-020 (owner answer, 2026-12-10)**: The app runner's handling of Ctrl-C and termination
  signals (the interrupted line, exit 130, the clean-up entries still run) MUST be proven by a test
  on Windows too. If Windows cannot be driven that way from a test, the limit MUST be recorded with
  the evidence in the template README and the check-list contract.

### Out of Scope

- The per-endpoint tenant isolation test template: spec 006. Until then the report lists it as rule
  4, part "isolation test", not built yet (FR-015).
- Rule 2 and the graph half of rule 3 (spec 011); rule 12 and `--drift` (spec 010); `--affected`
  (spec 012).
- Banning the design system's default color palette classes and named colors: a design-system
  decision, recorded as a follow-up.
- Upgrading apps generated from earlier template versions.
- Running toolkit verify on Windows without the Linux copy.

### Key Entities

- **Tenant-scoped table**: the table of an entity declared as belonging to an organization.
- **Declared invariant**: a required field, unique field, reference or organization column that an
  entity declares.
- **Home location**: the one file or folder pattern where a primitive may be used.
- **Toolkit check list**: the toolkit repository's own ordered list of checks, in the format 005
  defines for apps.
- **Exception entry**: a rule, a set of files and a reason, in the app's lint configuration.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of this spec's seeded violations (FR-017) make the check that owns them fail
  naming the right rule, and pass again once removed.
- **SC-002**: A freshly generated app passes verify with 0 failed checks, and its report shows 10
  rule rows checked (1, 3 at type level, 4 static guard, 5 to 11) plus the home-location check, and
  4 entries not built yet (2, 3 graph half, 4 isolation test, 12); if spec 006 landed first, rule 4
  is one checked row and 3 entries are not built yet (research E16).
- **SC-003**: The rule 11 check completes in 10 seconds or less on a new app and gives the same
  result on Windows and Linux.
- **SC-004**: The design system's own sources, the template and the 004b example pages pass the
  new rule 8 lint with 0 findings and at most the exceptions recorded in configuration.
- **SC-005**: Verify passes in the toolkit repository with 0 failed checks, and its report holds
  every item the bootstrap evidence report required: the commands, their exit status and the date,
  for typecheck, tests, the security scan and duplication.
- **SC-006**: The implementation fits roadmap size M (10 engineer-days or less), measured from
  logged hours.
- **SC-007**: The end-to-end tests of specs 003, 004, 004b and 005 still pass on template version 5.

## Size

Research figures (estimates, none measured): rule 4 about 1.25 days of its own work, rule 8 2.0,
rule 11 1.2, location checks 0.4, toolkit verify 0.7, plus seeded tests, the template version 5
release and evidence: about 7 to 8 engineer-days, inside size M. The plan put it at 7.85 days; the
owner's answers of 2026-12-10 (FR-019, FR-020) add 0.4 to 0.65 day, and the second analysis's
fixes (rule 4 in two parts, the check on exceptions written by hand, the pinned tests) add about
0.2 day, for 8.45 to 8.7 days (range 7.4 to 10.35, the top of the range over M).

A size checkpoint comes after rules 4 and 11 (User Stories 1 and 2), before any work a cut would
remove. If the projection is over M, the cuts are, in this order:
1. **Cut 1**: the color-function and hand-set text-direction rules of rule 8 stay written but are
   left off, and their seeds are dropped. This defers that part of FR-004, so taking the cut needs
   the owner to edit FR-004 at the checkpoint. It saves about 0.45 day.
2. **Cut 2**: the smallest toolkit verify. The six checks, the seeded coverage of FR-012 and the
   runner's fixture tests of FR-014 all stay. The wrapper script for the evidence run and the
   recorded negative run on a scratch copy are dropped: the evidence run is done by hand with the
   same steps, and the fixture tests still prove that a failing test, a clone and a high-severity
   finding fail. No requirement changes. It saves about 0.25 day.

## Proposed Changes Outside This Spec

Not applied; each needs the owner's approval and a constitution amendment:

- **P1 (constitution, rules table)**: rule 11 is enforced by "migration and constraint check +
  module tests" (FR-007), not a "migration checklist". Per the constitution's governance, this
  amendment lands together with the check.
- **P2 (constitution, bootstrap clause)**: constitution v1.3.0 (2026-12-09) already says the
  clause expires when spec 005b is Done. What remains is the PATCH amendment that removes the
  clause once 005b is Done.

## Assumptions

- 005 is built as its plan describes: the check list format, the common findings format for check
  programs, the vendored check package, exceptions as configuration blocks, and the report schema.
- The research prototypes in `specs/005-architecture-checks-verify/prototypes/` are the starting
  point for rule 4, rule 8, rule 11 and the location rule.
- Only the rule 8 research report had an independent review; the plan re-checks the others.
- The in-process database package is about 27 MB of dev dependency per app, accepted by the owner.
- Stack as in 003, 004, 004b and 005; TypeScript 6.0.3.
