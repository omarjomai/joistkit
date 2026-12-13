# Feature Specification: Architecture Checks and `codebase verify`

**Feature Branch**: `005-architecture-checks-verify`

**Created**: 2026-12-09

**Status**: In progress. Roadmap rule FR-007 blocked implementation until 004 is Done (its owner
task T062, hours log, is open) or the owner records an exception. The owner recorded that
exception on 2026-12-09, so implementation has started; 004's T062 stays open.

**Input**: User description: "Turn Codebase architecture rules 1, 3, 4–11 into failing checks and
build `codebase verify` with an evidence report. See roadmap 001, spec 005."

**Scope after the split of 2026-12-09**: this spec keeps `codebase verify`, the evidence report,
the app's own check list and CI, and rules 1, 3 (type level), 5, 6, 7, 9 and 10, with rule 8 in
its existing form. Rules 4 and 11, the rule 8 gaps, the home-location checks and verify on the
toolkit repository moved to spec 005b (`specs/005b-rule-checks-toolkit-verify/spec.md`).
Requirement numbers are kept; a moved requirement says so.

**Sources**:
- Roadmap `specs/001-v1-roadmap/spec.md`: Phase 1, catalog entries 005 and 005b, gate G1,
  traceability rows for the rules and for `codebase verify`.
- `.specify/memory/constitution.md` v1.3.1 (1.3.0 made the changes this spec relies on; 1.3.1 is a
  wording patch): Principles I, II, III, IV, V (including the bootstrap
  evidence clause) and VI, the UI constraints, the stack table (Quality, Workspace) and the
  architecture rules table.
- `Codebase v1 Spec.md`: sections "Architecture rules", "CLI" (`codebase verify [--affected]
  [--drift]`), "Agent workflow" and the module folder layout (`server/public.ts`).
- Hand-offs to 005 recorded by earlier specs: 003 work-log (dependency-cruiser, rule 8 gaps, the
  health call, verify and scanners in the app's CI), 004 work-log (home locations, the rule 5 ban
  on direct request calls, the generated-files check in verify) and 004b work-log (page and slot
  locations, rule 8 on pages, the rule 5 ban in web code).
- The toolkit as built on 2026-12-09: `@codebase/primitives` 0.2.0, `@codebase/web-primitives`
  0.1.0, the design-system starter packages 0.2.0, and template version 3 of the `web-business`
  app shell.
- Plan research of 2026-12-09: `research.md` and `research-raw.json` in this folder.

## Clarifications

### Session 2026-12-09

- Q: In what form does 005 make rule 4 a failing check? → A: Option A, a check that needs no
  running app; the per-endpoint isolation test stays with spec 006. (Rule 4 then moved to 005b.)
- Q: Does verify also check the toolkit repository? → A: Option A, yes. (Then moved to 005b.)

### Session 2026-12-09, after research (owner answers, all option a)

- Q: 005 is about 13 to 14 engineer-days against size M (10). Split or size exception? → A: Split.
  005 keeps verify, the report, the app's check list and CI, and rules 1, 3, 5, 6, 7, 9, 10. New
  spec 005b takes rules 4, 8, 11, the location checks and toolkit verify. The split costs a second
  template release, and the bootstrap evidence clause stays until 005b is Done.
- Q: May the 003 contracts change for the list-driven CI steps? → A: Yes: 003's shell-layout CI
  step contract, its CLI contract note on starting processes, and the step-list test (FR-024).
- Q: Own compose project for CI and verify containers? → A: Yes, so they can never delete a
  database the developer started (FR-023).
- Q: May web modules import types from the generated client? → A: Yes, type-only imports; values
  stay banned (FR-010).
- Q: Duplication threshold? → A: 50 tokens and 5 lines, exactly the benchmark's configuration; the
  tool's effective limit of 6 lines is recorded (FR-013).
- Q: Security rules file? → A: the full frozen file (about 1.7 MB) in every app (FR-014).
- Q: Seeded-violation tests? → A: one run of the owning check per violation, plus one full CI run
  per check step (FR-027).
- Q: Boundary details? → A: as researched: rule 7 covers the whole server-side module folder; the
  app's wiring files may import module internals; the ban on web code importing server source also
  applies to web tests (FR-006, FR-009, FR-011).
- The answers that concern rules 4, 8 and 11 and toolkit verify are recorded in spec 005b.

### Session 2026-12-09, after the analysis (owner answers, all option a)

- Q: Apply the analysis fixes to 005's documents? → A: Yes, all of them.
- Q: Port for the CI and verify containers? → A: Their own port, so CI and verify run while the
  developer's app is up (FR-023).
- Q: Seeded-violation CI runs for which steps? → A: Only the 8 check steps that own a rule
  (FR-027, SC-001).
- Q: Constitution wording (analysis findings C1 to C5)? → A: Approved and applied as constitution
  v1.3.0: verify runs the rules that have a check and lists the rest as not built yet; the
  bootstrap evidence clause ends when spec 005b is Done; the code graph on every verify starts
  with spec 011; `--affected` is required from spec 012; run details are excluded from the
  determinism rule.

### Session 2026-12-09, after the second and third analyses (owner answers, all option a)

- Q: Apply the medium and low fixes of both analyses to 005's documents? → A: Yes. The sentence
  "runs all twelve" in `Codebase v1 Spec.md` stays as it is; the constitution wins where they
  differ.
- Q: The first check list cannot cover every rule while 005 is being built, and verify refuses
  such a list. How to keep verify testable from Phase 3? → A: That list marks the rules whose
  check is not added yet as "not built yet" owned by spec 005, and each entry names only the rules
  it really checks; the task that adds a rule's check removes the mark. The released template has
  none (FR-018).
- Q: Port for CI and verify? → A: Fixed at 3100, with the limit written down: one CI or verify run
  per machine at a time, and a failure that names the port when it is taken (FR-023).

## Dependency Status

Roadmap rule FR-007 says a child spec must not start implementation until its dependencies are
Done. 005 depends on 004. 004 is implemented (61 of 62 tasks), but its owner task T062 (log the
hours and compare them with size M) is open. So 004 is not Done.

- This spec, its plan, tasks and analysis could be written before that. No code, template change
  or package for 005 was to be written until 004 is Done or the owner records an exception; the
  owner recorded the exception on 2026-12-09 (work-log Decisions; roadmap Revision Log).
- 005 does not depend on 004b in the roadmap, but it checks what 004b delivered (pages, slot fills,
  the page list) and builds on template version 3, which 004b released. 004b is also not Done (its
  owner task T053, hours, is open). This spec treats 004b's outputs as they are on 2026-12-09.
- Spec 005b depends on 005: it adds its checks to the check list, the report and the vendored check
  package that 005 creates.
- Nothing here changes spec 002's benchmark kit. Where 005 reuses a benchmark setting (the
  duplication threshold, the frozen security rule set), it copies it.

This spec owns none of the decisions in the roadmap's Decision Register (D1–D7). D1 is resolved
(pnpm workspaces + dependency-cruiser); 005 adds the dependency-cruiser half to apps.

## User Scenarios & Testing *(mandatory)*

There are three kinds of user:
- **Coding agents** change Codebase apps. They must not report a task done until the checks are
  green, and they attach the evidence report to their result.
- The **project owner** reviews changes by reading the evidence report instead of re-checking
  formatting and structure by hand, and builds reference app #1 (specs 006 and 007).
- The **app's own CI** runs on every push of a generated app, with no Codebase toolkit present.

Today the architecture rules exist mostly as prose and as toolkit tests on fixtures. A new app
enforces only part of rule 5 (the generated files must be current), part of rule 8 (three lint
patterns) and rule 3 at type level. Duplication and security scanning happen only in hand-written
evidence reports. This spec turns each rule in its scope into a check that fails, and gives agents
and the owner one command that runs every check and writes one report.

### User Story 1 - One command, one report (Priority: P1)

An agent finishes a change in a Codebase app and runs `codebase verify` in the app's folder. The
command runs every check (types, tests, lint, the architecture rules, duplication, security), keeps
going after a failure so that every problem is found in one run, prints a short summary, and writes
an evidence report. It exits with success only when every check passed.

**Why this priority**: The constitution forbids reporting done without a green verify. Without this
command nothing can replace the hand-written evidence reports.

**Independent Test**: Generate a new app and run `codebase verify` in it. The command exits with
success and writes the report. Every rule in scope shows as passed; the rules that later specs add
show as not built yet, with their owning specs.

**Acceptance Scenarios**:

1. **Given** a freshly generated app, **When** the agent runs `codebase verify`, **Then** every
   check runs, the command exits with success, and the report lists every check with its command,
   exit status and result.
2. **Given** an app with two unrelated violations, **When** the agent runs `codebase verify`,
   **Then** both are reported in the same run, each with its rule, file and line, and the command
   exits with the "checks failed" status.
3. **Given** any run, **When** the agent passes `--json`, **Then** the report is printed as data on
   standard output and nothing else is printed there.
4. **Given** a machine where a required tool is missing (for example the security scanner), **When**
   the agent runs `codebase verify`, **Then** that check is reported as "could not run", with the
   tool's name, and the overall result is not a pass.
5. **Given** the agent passes `--affected` or `--drift`, **When** the command starts, **Then** it
   stops with a usage error that names the spec that will add the flag (012 and 010).

---

### User Story 2 - Each rule fails the build when broken (Priority: P1)

For each architecture rule in scope (1, 3 at type level, 5, 6, 7, 8 in its existing form, 9, 10), a
typical violation planted in a new app makes verify fail and names the rule. Removing the violation
makes verify pass again.

**Why this priority**: This is the roadmap's exit evidence for 005 ("one seeded violation per rule
in scope, each failing the build") and part of gate G1.

**Independent Test**: For each rule, plant its seeded violation (FR-027) in a freshly generated app
and run the check that owns it; then remove it and run again. All seeded violations are proven
against the same final configuration, so one check cannot silently switch off another.

**Acceptance Scenarios**:

1. **Given** module A imports a file inside module B other than B's public entry, **When** verify
   runs, **Then** rule 1 fails, naming both files.
2. **Given** an operation without a policy (also behind a type-suppression comment or a cast),
   **When** verify runs, **Then** rule 3 fails.
3. **Given** web code that calls the server directly instead of through the generated client,
   **When** verify runs, **Then** rule 5 fails at that line.
4. **Given** server domain code that imports the HTTP framework or UI code, **When** verify runs,
   **Then** rule 7 fails at that import.
5. **Given** a hex color in a class name of web code, **When** verify runs, **Then** rule 8 fails
   at that line.
6. **Given** a block of code copied into a second file, **When** verify runs, **Then** rule 9 fails,
   naming both places.
7. **Given** a high-severity pattern from the pinned rule set in app code, **When** verify runs,
   **Then** rule 10 fails at that line.
8. **Given** any of these violations is removed, **When** verify runs again, **Then** that rule
   passes.

---

### User Story 3 - The app's own CI enforces the same rules (Priority: P1)

A team pushes a generated app to its repository. The app's CI fails on the same violations that
verify reports, using only the app's own files: the toolkit is not installed and not referenced.

**Why this priority**: The constitution says each architecture rule "MUST be a failing check in
CI", and an app must build, run and deploy without Codebase present. A rule that only the toolkit
can check would stop being enforced the day the app leaves the toolkit's machine.

**Independent Test**: In a freshly generated app with no toolkit present, run the app's local CI
command with a seeded violation planted for each check step that owns a rule (8 steps): each run
fails at that step. Without violations, the CI command passes all its steps.

**Acceptance Scenarios**:

1. **Given** a new app with no violation, **When** its CI command runs, **Then** every step passes,
   including the new architecture, duplication and security steps.
2. **Given** a seeded violation of any rule in scope, **When** the app's CI command runs, **Then**
   it fails at the step that checks that rule.
3. **Given** the app's files, **When** they are searched for references to the toolkit, **Then**
   none are found (the 003 independence test still passes).
4. **Given** a developer runs the app with its own containers, **When** CI or verify runs on the
   same machine, **Then** it runs to the end on its own port, and the developer's containers and
   database are left untouched.

---

### User Story 4 - Primitives stay in their home locations

Moved to spec 005b (owner decision, 2026-12-09).

### User Story 5 - Design-system rule without known gaps

Moved to spec 005b (owner decision, 2026-12-09). In 005 the existing design-system lint runs under
verify as it is (FR-012).

### User Story 6 - Verify the toolkit itself

Moved to spec 005b (owner decision, 2026-12-09).

### Edge Cases

- **Silencing a check.** An inline comment that switches off a check (a lint disable comment, a
  duplication-ignore marker, a security-scan ignore comment or a nested scan-ignore file) is itself
  a violation. Exceptions go into the app's check configuration, where review sees them.
- **Type suppression.** An operation without a policy hidden behind a suppression comment or a
  cast still fails verify: the app refuses to load such an operation, and verify loads it.
- **Generated, vendored and copied files.** The generated client, the generated description, the
  generated table list, the vendored packages and the copied database migrations are excluded from
  the duplication and design-system checks, but the generated files must be current (rule 5).
- **Tests.** Test files may stub or call the network (for example the start page test and the
  health test). The ban on direct request calls applies to app source, not tests. The ban on web
  code importing server source applies to web tests too. Duplication and security scanning include
  tests.
- **Several violations of one rule.** All are reported, not only the first.
- **A failure with no location.** Some checks cannot name a file and line (a stale generated file,
  the image build, the container steps). Their finding points at a fixed file named in the check
  list (for example the generated client, or the compose file), line 1.
- **A tool fails to start or crashes.** The check is "could not run", never "passed". Its output
  tail is kept in the report's run details.
- **A check that reports problems but exits with success.** Treated as "could not run": the app's
  CI would pass on it, so the list is wrong.
- **Stale report.** Verify removes the previous report when it starts, so an interrupted run never
  leaves an old green report to attach.
- **Files change during the run.** If the fingerprint of the checked files differs before and after
  the run, the result is not a pass.
- **The CI port is taken, or two runs at once.** CI and verify use one fixed port and one compose
  project per app, so only one CI or verify run fits on a machine at a time. When the port is
  taken, the step that starts the containers fails and names the port; cleanup still runs.
- **Not an app.** Run in a folder without a check list, verify stops with a target error. Run in an
  app made from an older template (versions 1–3), it stops and says which template version it needs
  (upgrades are out of v1).
- **Security findings below high.** Medium and low findings are listed in the report but do not
  fail the run. The standing medium finding about the package manager's release-age setting (an
  open 003 owner question) stays visible.
- **The health call.** Since 004 the start page calls the health check through the generated
  client, so no exemption from rule 5 is needed.
- **The app's own wiring.** Files directly under `apps/api/src` and `apps/web/src` (the app
  definition, the server entry, the web entry, the page list and similar) assemble modules; they
  are not modules, so rule 1 does not apply to them and they may import module internals. They are
  still subject to rules 5, 7 and 8 where those apply.
- **Slot fills across modules.** A fill in module B needs the extension point of a page in
  module A. It reaches it through A's web public entry (FR-006), not through A's page file.
- **Two modules with the same name** on the server and web sides are the same module.
- **One import, two rules.** An HTTP framework import inside a module breaks rule 5 (a hand-written
  route) and rule 7 (domain code importing HTTP); both findings are reported.

## Requirements *(mandatory)*

### Functional Requirements

**The command**

- **FR-001**: `codebase verify` MUST run in a generated app's root folder, be non-interactive,
  accept `--json` and `--help`, and use the exit statuses of the existing CLI contract (0 success,
  1 internal error, 2 usage, 4 target) plus one new status for "checks failed or could not run".
- **FR-002**: Verify MUST run, in the order of the app's check list, the install, the typecheck
  (including the check that generated files are current), lint, the architecture rule checks in
  scope, the duplication check, the security scan and the app's tests: every test suite its CI
  runs, including the end-to-end tests against the built app.
- **FR-003**: Verify MUST run every check even when an earlier one fails, unless a later check
  cannot run without the earlier one (for example tests after a failed install); that check is then
  "could not run". The overall result is a pass only when every check passed.
- **FR-004**: Each check result MUST be one of: passed, failed, or could not run (tool missing,
  wrong version, crashed, timed out, or blocked by an earlier check). "Not built yet" is not a
  check result: it is a row of the rules table (FR-018), neither a pass nor a failure, and it never
  turns the result red.
- **FR-005**: `--affected` and `--drift` MUST be rejected with a usage error that names the spec
  adding them (012 and 010).

**The architecture rules**

- **FR-006 (rule 1)**: A module is a folder directly under `apps/api/src/` (server side) or
  `apps/web/src/` (web side), other than the generated folder. Code in one module MAY import
  another module only through that module's public entry: `server/public.ts` on the server side
  and `web/public.ts` on the web side. Any other import across modules fails. Files directly under
  those two folders are the app's wiring, not modules. A module needs a public entry only once
  another module imports from it.
- **FR-007 (rule 3, type level)**: An operation without a policy MUST fail verify, also when hidden
  behind a type-suppression comment or a cast, and the finding MUST be labelled rule 3 in both
  cases. The graph half of rule 3 is spec 011's.
- **FR-008 (rule 4)**: Moved to spec 005b.
- **FR-009 (rule 5)**: Verify MUST fail when:
  - (a) a generated file (web client, API description, table list) is older than the operations;
  - (b) web app source (outside the generated folder and tests) calls the server other than through
    the generated client: direct request calls, other HTTP or socket clients, or a second client
    built by hand;
  - (c) server app source declares a route or controller by hand: the only routes are the generated
    ones, and only the server entry may use the HTTP framework, without adding routes of its own;
  - (d) a page or slot fill file declares its own types for API data (its types come from the
    generated client), or web code (tests included) imports server source to borrow its types.
  Types that do not describe API data (for example the language code) remain allowed elsewhere in
  web code.
- **FR-010 (rule 6)**: Business rules live in operations. Verify MUST fail when module web code
  imports server source (the same import FR-009 (d) bans; its finding is labelled rule 5), a
  request library, or values from the generated client (type-only imports
  from the generated client are allowed; owner answer, 2026-12-09), so web modules cannot fetch or
  reshape server data themselves; or when a page or slot fill file contains anything other than
  page definitions or slot fills and the small components a fill shows. The server side of rule 6
  rests on FR-009 (c): there are no hand-written controllers to hold rules.
- **FR-011 (rule 7)**: Server domain code (every file of a server-side module folder) MUST NOT
  import the HTTP framework, the server's network layer, UI libraries, the design system, the web
  primitives or web app source. Verify fails at each such import.
- **FR-012 (rule 8, existing form)**: Verify MUST run the existing design-system lint (hex colors,
  arbitrary values and physical directions in class names and strings of script files) on all web
  app source, pages and slot fills included, and report its findings as rule 8. The lint for rule 8
  and the lint for rule 5 MUST both stay active on the same files (one must not replace the other).
  Closing the known gaps (style objects, style sheets, more forms) is spec 005b's; the report says
  so in the rule 8 row.
- **FR-013 (rule 9)**: Verify MUST fail on any duplicated block of at least 50 tokens and 5 lines
  (the benchmark's configuration, copied), in app source and tests, excluding generated files,
  vendored packages, copied database migrations and lockfiles. With these values the tool lets some
  copies of exactly 5 lines pass; its effective limit is 6 lines (owner answer, 2026-12-09).
- **FR-014 (rule 10)**: Verify MUST run the security scan with the full pinned rule set stored in
  the app (no network needed), and fail on any high-severity finding ("high" is the scanner's
  highest severity level). Lower findings are listed, not failing.
  > **Amended 2026-12-12 (owner decision, Joistkit release, option A):** the rule set is no longer
  > shipped in the template. Its license (Semgrep Rules License v1.0) does not allow redistributing
  > it. Each app downloads it once with `pnpm security:rules` (the six registry packs this spec's
  > rule file was frozen from) and keeps it as `config/semgrep-rules.yml`. The scan itself still
  > runs offline on that file; when the file is missing the check fails and says how to get it, and
  > the app's CI downloads it first if it is missing. One toolkit-wide pinned rule set is no longer
  > possible (the registry is not versioned): each app is pinned from its first download. Details:
  > `specs/joistkit-release/work-log.md`.
- **FR-015 (rule 11)**: Moved to spec 005b.
- **FR-016 (locations)**: Moved to spec 005b.
- **FR-017 (silencing)**: An inline comment or nested ignore file that switches off a check in
  scope MUST fail verify and the app's CI (Edge Cases): lint disable comments in script files,
  duplication-ignore markers and security-scan ignore comments in any scanned file, and a
  scan-ignore file below the app root. Exceptions live only in the app's check configuration.
- **FR-018 (rules not built yet)**: The report MUST list as "not built yet", each with its owning
  spec: rule 2 (011), the graph half of rule 3 (011), rule 4 (005b), rule 11 (005b), rule 12 (010)
  and the home-location checks (005b). The report therefore always covers all twelve rules. A check
  list that leaves a rule covered by neither a check nor such an entry is refused. While 005 is
  being built, the template's list marks its own not-yet-added checks the same way (owned by
  spec 005); the released template version 4 has no such mark.

**The evidence report**

- **FR-019**: Verify MUST write the report in two forms: data (JSON) and a short readable summary
  (Markdown) for attaching to a result. Both go in the app's `.codebase/` folder, which is not
  committed. `--json` prints the data form on standard output.
- **FR-020**: The report MUST contain, for each check: its name, the rule numbers it covers, the
  exact command run, the exit status, the result (FR-004), the findings (rule, file, line, message)
  and, for "could not run", the reason. It MUST also contain the overall result, a table of the
  twelve rules, the toolkit version, the app's template version and the versions of the tools run.
  It is therefore a superset of the bootstrap evidence report (commands, exit status, date).
- **FR-021**: The report MUST keep run details that change from run to run (date, durations, tool
  output tails) in one separate section. Everything else MUST be identical for two runs on
  unchanged files, with findings in a fixed order and paths written the same way on every operating
  system.
- **FR-022**: The report MUST identify what it checked: a fingerprint of the checked files, taken
  before and after the run, so a reviewer can tell whether the report matches the change.

**The app's CI**

- **FR-023**: A new app MUST carry its own list of checks, and its CI command MUST run the same
  checks that verify runs, with the same commands, from the app's own files only. Verify reads the
  app's list, so the two cannot disagree. CI stops at the first failing check; verify runs them
  all. The containers that CI and verify start MUST run in their own compose project and on their
  own port, so CI and verify run while a developer's app is up, and that app and its database are
  never touched (owner answers, 2026-12-09). The port is fixed; a port set in the caller's
  environment for the app does not move it.
- **FR-024**: The app's CI steps come from the check list; its step list changes, and so do 003's
  shell-layout contract, 003's CLI contract note about starting processes (it holds for
  `codebase new` only), and 003's test that pins the step list (contract changes approved by the
  owner on 2026-12-09, not weakened tests). The hosted CI workflow installs the tools that the
  package manager cannot provide, at the versions the check list pins.
- **FR-025**: New apps MUST get these checks as template version 4. Apps from versions 1–3 are not
  upgraded (out of v1), and verify refuses them with a message that says so.

**The toolkit**

- **FR-026**: Moved to spec 005b.

**Proof**

- **FR-027**: Seeded violations MUST cover, in a freshly generated app with every check configured
  together:
  - rule 1: a cross-module import past the public entry, on each side;
  - rule 3: an operation without a policy, and the same behind a suppression comment;
  - rule 5: a stale generated file, a direct request call in web code, a hand-written route, an
    API type declared in a page, and web code importing server source;
  - rule 6: a web module importing a value from the generated client, and a page file holding code
    of its own;
  - rule 7: server domain code importing the HTTP framework, and importing UI code;
  - rule 8: one case per existing lint pattern;
  - rule 9: a copied block;
  - rule 10: a high-severity pattern from the pinned rule set;
  - silencing: one case per form in FR-017.
  Each MUST make the check that owns it fail naming the right rule, with the violation's file and
  line (for a check that cannot name a location, the fixed file of its check-list entry). With the
  violation removed, the check MUST pass. In addition, for each of the 8 check steps that own a
  rule (the silencing step counts: it owns the silencing label), one seeded violation MUST make the app's full CI command fail at that step, and one verify
  run with several seeded violations MUST report all of them (owner answers, 2026-12-09).
- **FR-028**: The seeded violations MUST be permanent tests of the toolkit, run with its end-to-end
  suite, not a one-off demonstration.
- **FR-029**: 005's own work MUST carry the bootstrap evidence report of constitution Principle V
  (v1.3.0: the clause stays in force until spec 005b is Done), plus a verify report of a freshly
  generated app.

### Out of Scope

- Rules 4 and 11, the rule 8 gaps, the home-location checks, and verify on the toolkit repository:
  spec 005b.
- Rule 2 (a module writes only tables it owns) and the graph half of rule 3: spec 011.
- Rule 12 and `verify --drift`: spec 010. `verify --affected`: spec 012.
- Building the code graph on every verify (constitution Principle VI): spec 011.
- The module manifest and its `tests` field that will tell verify which suites each module needs:
  spec 008. Until then verify runs every suite the app's CI runs.
- The evidence report on reference app #1 (gate G1): app #1 is built in 006 and 007; 005's exit
  evidence is a freshly generated app.
- Upgrading apps generated from template versions 1–3.
- The 004b follow-up about free text that looks like a date-time: a page-pattern display issue,
  not an architecture rule; moved to the first spec with a real screen that needs it (006 or 007).
- Running the hosted CI workflow on a real repository: that needs a repository and a login, so it
  stays an owner task, as in 003.
- `AGENTS.md` and the agent guide: spec 012.

### Key Entities

- **Check**: one named step, with the rule numbers it covers, its command, what it needs, and how
  its output becomes findings.
- **Check list**: the app's own ordered list of checks, read by both verify and the app's CI. It
  also records the template version, the pinned tools, and the rules not built yet.
- **Check result**: passed, failed or could not run, with exit status, reason and findings.
- **Finding**: one problem: rule, file, line, message.
- **Evidence report**: all check results, the table of the twelve rules, the overall result,
  versions, the fingerprint of the checked files, and a separate section for run details; written
  as data and as a readable summary.
- **Seeded violation**: a small planted change that breaks one rule, used to prove the check fails.
- **Check package**: the vendored package that carries the lint rules and the small check programs
  into the app, so the app's CI needs nothing from the toolkit.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of seeded violations (FR-027) make the check that owns them fail naming the
  right rule, and pass again once removed; for 100% of the check steps that own a rule (8), one
  seeded violation makes the app's CI command fail at that step.
- **SC-002**: A freshly generated app passes verify with 0 failed checks, and its report covers all
  12 rules: 8 checked (1, 3 at type level, 5, 6, 7, 8 in its existing form, 9, 10) and the rest
  listed as not built yet with their owning specs (2, 3 graph half, 4, 11, 12).
- **SC-003**: Two verify runs on unchanged files produce reports that are identical outside the run
  details section.
- **SC-004**: 0 checks are reported as passed when their tool is missing, at the wrong version,
  crashed or timed out.
- **SC-005**: 100% of findings in the report carry a rule (a rule number, or a label such as
  typecheck or tests for checks outside the twelve rules), a file and a line, so the owner can find
  each problem without rerunning anything.
- **SC-006**: Verify on a freshly generated app, with the complete check list, completes in 5
  minutes or less on the owner's machine, end-to-end tests included.
- **SC-007**: A new app from `codebase new` passes its full CI command, and the end-to-end tests of
  specs 003, 004 and 004b still pass (with 003's step list test updated per FR-024).
- **SC-008**: The implementation fits roadmap size M (10 engineer-days or less), measured from
  logged hours.
- **SC-009**: The bootstrap evidence for the toolkit and for a fresh app shows 0 high-severity
  security findings and 0 duplicated blocks above the threshold in hand-written code.
- **SC-010**: Moved to spec 005b.

## Size and Split

Research estimated the original spec at 12.1 engineer-days (10.35 after every cut it listed); a
later roll-up of the finished topics gave about 13 to 14. Roadmap size M is 10. The owner chose a
split on 2026-12-09:

- **005 (this spec)**: verify, the report, the check list and CI, the check package, rules 1, 3, 5,
  6, 7, 9, 10, rule 8 as it is, silencing for these checks, template version 4. Plan estimate: 7.55
  engineer-days (range 6.5 to 9), inside M.
- **005b**: rules 4, 11, the rule 8 gaps, the location checks, toolkit verify, template version 5.

Costs of the split, accepted by the owner: a second template release (version 5), and the bootstrap
evidence clause stays in force until 005b is Done. If 005 still runs over M, the first cut is the
silencing forms that need a text search (keeping the two that tools give by configuration),
recorded as a follow-up for 005b.

## Proposed Changes Outside This Spec

Applied on 2026-12-09 at the owner's instruction: the roadmap split (catalog entries 005 and 005b,
dependency map, traceability, phase estimate, Revision Log) and a note in 003's shell-layout
contract that template version 4 changes the CI step list.

Applied on 2026-12-09 as constitution v1.3.0, at the owner's decision (analysis findings C1 to C5):

- **P1 (Principle V)**: verify runs every architecture rule that has a check and lists the others
  as not built yet with their owning spec.
- **P2 (Principle VI)**: the code graph is built on every verify from spec 011 on.
- **P3 (Principle V and agent workflow)**: until spec 012 adds `--affected`, a full
  `codebase verify` run satisfies the requirement.
- **P5 (bootstrap clause)**: the clause ends when spec 005b is Done.
- **C5 (Principle VI)**: a command's run details (date, durations) sit in a separate run section
  that is excluded from the determinism rule.

Not applied:

- **P4 (constitution, rules table, rule 11)**: moved to spec 005b with rule 11.
- `Codebase v1 Spec.md` still says verify "runs all twelve"; it is a source document and is not
  edited. The constitution wins where they differ.

## Assumptions

- **Module boundary**: a module is a folder, as in the template. Its public entries are
  `server/public.ts` (v1 Spec) and `web/public.ts` (added here so slot fills can reach another
  module's extension points). Spec 008 formalises the module contract and may refine this.
- **Duplication threshold and security rule set**: the benchmark kit's values and frozen rule set
  (spec 002), copied, so the numbers stay comparable with the baseline. "High" is the scanner's
  highest severity level, as in the benchmark harness.
- **The health call**: already generated (004 FR-015); no rule 5 exemption.
- **Tools that the package manager cannot provide** (the security scanner): the app's CI installs
  them at pinned versions; on a machine without them verify reports "could not run".
- **Where verify runs**: wherever the app's CI runs (Linux, including WSL on the owner's machine),
  with Docker available for the end-to-end tests.
- **Known limits of the checks**, from research: the import rules and the request and route rules
  work from lists of library names and code patterns, so an unlisted library or an aliased call can
  pass; line numbers of import findings are looked up and can be approximate. They are recorded in
  `research.md` (under "Limits" in each topic) and go into the app's README.
- **New dev dependencies** need no release-age exception at the versions researched; any that does
  is recorded, since the release-age setting is still an open owner question.
- Stack as in 003, 004 and 004b; TypeScript 6.0.3.
