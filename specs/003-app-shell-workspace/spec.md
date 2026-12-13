# Feature Specification: App Shell and Workspace (`codebase new`)

**Feature Branch**: `003-app-shell-workspace`

**Created**: 2026-12-08

**Status**: Ready. Started before G0 by owner decision on 2026-12-08. The owner lifted the
implementation block on 2026-12-08; G0 itself has not passed.

**Input**: User description: "Create the `codebase new <app> --profile web-business` command that
produces an empty app shell with CI, container delivery, lint config and design-system packages.
See roadmap 001, spec 003."

**Sources**: roadmap `specs/001-v1-roadmap/spec.md` (Phase 1, catalog entry 003, decisions D1, D2
and D5), `.specify/memory/constitution.md` v1.2.0, `Codebase v1 Spec.md`.

## Gate Exception

Roadmap rule FR-008 says the first spec of Phase 1 waits until gate G0 is recorded as passed. G0
has not passed: spec 002 is stopped at its stage 4, and its baseline runs have not happened.

- **2026-12-08, start**: the owner decided to start this spec before G0. At first the exception
  covered specification and planning only.
- **2026-12-08, block lifted**: the owner lifted the implementation block. Implementation may
  start (tasks T001, T003). G0 stays open in the roadmap Gate Log; lifting the block does not pass
  the gate.
- Nothing produced here may change the spec 002 benchmark kit, its tasks or its seeds. Spec 002
  measures work done without Codebase.
- The roadmap records the exception in its Revision Log and in the FR-008 exception clause (P1,
  applied 2026-12-08; see [Changes Outside This Spec](#changes-outside-this-spec)).

## Clarifications

### Session 2026-12-08

- Q: Which workspace tooling should the shell and the toolkit use (D1)? → A: pnpm workspaces with
  dependency-cruiser (FR-008).
- Q: Which web framework for v1 (D2)? → A: React + Vite single-page app; Next.js later as a
  separate profile (FR-009).
- Q: Where do the design-system packages live at first (D5)? → A: in the toolkit's own repository
  (FR-024).

The answers match the constitution's stack table, so none of them needs an amendment.

- Q: How does the shell get a database for local development (analysis finding U1)? → B: a compose
  override file that publishes the database on 127.0.0.1 only, used for local development only
  (FR-011). The container run still publishes only the app port (FR-018).
- Owner, 2026-12-08: all 15 findings of the first `/speckit-analyze` run are to be fixed, and
  P1–P6 are approved and applied (see [Changes Outside This Spec](#changes-outside-this-spec)).

## User Scenarios & Testing *(mandatory)*

There are two kinds of user. The **project owner** starts new business apps. **Coding agents**
run the same command on the owner's behalf. Both need one command that gives a working, guarded
starting point, so the first feature work begins on a shell that already builds, tests, ships and
follows the design system.

### User Story 1 - Create a working app shell with one command (Priority: P1)

The owner runs `codebase new acme-portal --profile web-business`. A new folder `acme-portal`
appears. It holds an empty app with three parts: a web front end, an API with a health endpoint,
and a database migration step. After the documented install step, the owner can type-check it,
test it, build it and run it locally. The start page shows the app name and whether the API is
healthy.

**Why this priority**: Every later spec starts from this shell. Spec 004 adds the primitives to
it, specs 006 and 007 build reference app #1 on it, and spec 010 installs modules into it.
Without it nothing else in Phase 1 can begin.

**Independent Test**: In an empty folder, run the command, then the shell's documented install,
type-check, test, build and run steps with no edits in between. Open the start page and confirm it
reports the API as healthy.

**Acceptance Scenarios**:

1. **Given** an empty parent folder, **When** the owner runs `codebase new acme-portal --profile
   web-business`, **Then** a folder `acme-portal` is created with the complete shell and the
   command exits with status 0.
2. **Given** a freshly created shell, **When** the owner runs its documented type-check, test and
   build steps, **Then** each exits with status 0 without any file being edited.
3. **Given** a freshly created shell running locally (`pnpm dev`) against the local development
   database (FR-011), **When** the owner opens
   the start page, **Then** it shows the app name and an "API healthy" status, and the database
   schema has been brought up to date by the migration step.
4. **Given** the start page is open, **When** the API stops answering or reports unhealthy,
   **Then** the page shows an error state for the API status, not a blank screen. While the status
   is loading, it shows a loading state.

---

### User Story 2 - Ship the shell as one container (Priority: P1)

The owner builds the shell into a single container image and starts it together with a database
using one documented command. On start, the app applies pending database migrations, then serves
the web front end and the API on one port. A health check reports healthy.

**Why this priority**: Container delivery is part of the roadmap's exit evidence for 003. It must
be in the shell from day one so every later app ships the same way.

**Independent Test**: From a fresh shell, run the documented container start command. Wait for the
health check to report healthy. Load the start page through the single published port. Confirm
that the database port is not published to the host.

**Acceptance Scenarios**:

1. **Given** a fresh shell, **When** the owner runs the documented container start command,
   **Then** one app image is built, the app and its database start, migrations are applied, and
   the health check reports healthy.
2. **Given** the running containers, **When** the owner lists the published ports, **Then** only
   the app port is published.
3. **Given** the app was started once, **When** it is stopped and started again with a rebuilt
   image, **Then** the migration step finds nothing to apply and the database contents are kept.
4. **Given** the database is unreachable at start, **When** the app starts, **Then** it fails with
   a clear message, the health check reports unhealthy, and no partly migrated state is left.

---

### User Story 3 - Continuous integration from the first commit (Priority: P2)

The shell contains a CI pipeline definition. When the shell is pushed to the CI provider, the
pipeline installs dependencies from the lockfile, type-checks, lints with the design-system lint
config, runs the tests, builds the container image, and smoke-tests the container through its
health check. The same sequence can be run locally with one command, so the owner can reproduce
any CI failure without pushing.

**Why this priority**: The roadmap's exit evidence says the shell "passes CI". CI is also where
spec 005 later plugs in `codebase verify`. It comes after P1 because a shell that runs locally is
already useful while the CI provider is being set up.

**Independent Test**: Run the local CI command on a fresh shell and confirm every step passes.
Then push a fresh shell to the CI provider and confirm the pipeline passes on its first run.

**Acceptance Scenarios**:

1. **Given** a fresh shell, **When** the owner runs the local CI command, **Then** install,
   type-check, lint, test, image build and container smoke test all pass, in that order.
2. **Given** a fresh shell pushed to a new repository on the CI provider, **When** the pipeline
   runs, **Then** it passes on the first run without edits.
3. **Given** a shell where one test was made to fail, **When** CI runs, **Then** the pipeline
   fails at the test step and later steps do not run.

---

### User Story 4 - Design system wired in from the start (Priority: P2)

The shell depends on the design-system packages: tokens, components, page patterns and the
design-system lint config. Its start page is built from a design-system page pattern and
components, uses only tokens for color and spacing, and has an Arabic (right-to-left) and an
English version. If someone adds a hard-coded color, an arbitrary utility value or a physical
left/right direction, lint fails.

**Why this priority**: The constitution requires design-system tokens, page patterns, RTL and i18n
from day one. Wiring them into the shell means no later app starts without them. It is P2 because
it builds on a shell that already runs (US1).

**Independent Test**: Switch the start page between English and Arabic and confirm text and
layout direction change. Then add one hard-coded color to the start page and confirm lint fails
and names the rule.

**Acceptance Scenarios**:

1. **Given** a fresh shell, **When** the owner switches the start page language to Arabic,
   **Then** the text is Arabic and the layout runs right to left. Switching back gives English,
   left to right.
2. **Given** a fresh shell, **When** the owner inspects its dependencies, **Then** the tokens,
   components, page patterns and lint config each come from the design-system packages at one
   recorded version.
3. **Given** a fresh shell, **When** a hard-coded color, an arbitrary utility value or a physical
   left/right direction is added to the start page, **Then** lint fails for each of the three and
   names the design-system rule that was broken.

---

### User Story 5 - Predictable for agents (Priority: P3)

A coding agent runs `codebase new` with `--json` and gets a machine-readable result: the created
path, the profile, the versions used and the list of files written. Invalid requests fail with a
machine-readable error and leave nothing behind. Running the command twice with the same inputs
gives identical files.

**Why this priority**: The constitution requires every command to be non-interactive, to accept
`--json` and to be deterministic. Agents depend on that. It is P3 because the shell is useful to
the owner before agents use it.

**Independent Test**: Run the command twice into two empty folders with the same inputs and
compare the trees byte by byte. Then run each invalid case listed below and check the exit status,
the error output and that nothing was written.

**Acceptance Scenarios**:

1. **Given** the same app name, profile and toolkit version, **When** the command runs twice into
   two empty folders, on Windows or Linux, **Then** the two file trees are byte-identical.
2. **Given** `--json`, **When** the command succeeds, **Then** standard output is a single JSON
   document listing the created path, profile, toolkit version, design-system version and every
   file written. Nothing else is printed to standard output.
3. **Given** an invalid request (see Edge Cases), **When** the command runs, **Then** it exits with
   a non-zero status, explains the problem (as JSON when `--json` is given), and writes no file.
4. **Given** any invocation, **When** the command runs, **Then** it never waits for keyboard input.

### Edge Cases

- **Target folder already exists and is not empty**: the command refuses and writes nothing. It
  never merges into or overwrites an existing folder.
- **Invalid app name** (empty, uppercase letters, spaces, a leading digit, a trailing or double
  dash, longer than 50 characters, or a reserved name): the command refuses and states the naming
  rule. A name starting with a dash is read as an option and refused as a usage error.
- **Unknown or missing profile**: the command refuses and lists the supported profile
  (`web-business`). `--profile` is required, so a later second profile never changes what an
  existing command line does.
- **Generation interrupted** (crash, disk full, Ctrl-C): no half-written shell is left in the
  target folder.
- **Shell created inside another workspace** (for example inside the toolkit's own folder): the
  shell still installs and builds as its own standalone workspace and does not join the parent.
- **Toolkit missing afterwards**: the shell installs, builds, runs and ships with the toolkit
  uninstalled or deleted (constitution Principle VI).
- **Different operating systems**: generated files are identical on Windows and Linux (same line
  endings, same file modes where the file system supports them).
- **Port already in use when running locally**: the API port (`APP_PORT`, default 3000) and the web
  dev server port (`WEB_DEV_PORT`, default 5173) are read from environment variables with
  documented defaults, and the error names the variable that holds the taken port. (Owner,
  2026-12-08, analysis L1 = B)
- **No network during generation**: generation works offline. Installing dependencies afterwards
  needs network or a filled package cache, and the shell's README says so.
- **Missing prerequisites** (runtime, package manager or container engine at the wrong version):
  the shell's documented steps fail with a message naming the missing prerequisite and the
  required version.

## Requirements *(mandatory)*

### Functional Requirements

**The command**

- **FR-001**: The toolkit MUST provide `codebase new <app> --profile <profile>`, which creates a
  new folder named `<app>` in the current folder, holding a complete app shell for the profile.
- **FR-002**: `web-business` MUST be the only accepted profile. `--profile` MUST be required.
- **FR-003**: The command MUST be non-interactive, MUST accept `--json`, and with `--json` MUST
  print exactly one JSON document to standard output, on success and on failure.
- **FR-004**: The command MUST be deterministic. The same app name, profile and toolkit version
  MUST produce byte-identical files on every supported operating system. Generated files MUST NOT
  contain timestamps, machine names, user names, absolute paths or random values.
- **FR-005**: The command MUST validate the app name and the target folder before writing
  anything. It MUST refuse a non-empty existing target, and it MUST leave no partial output when
  it fails or is interrupted.
- **FR-006**: The command MUST work offline and MUST NOT install dependencies, start containers or
  contact any network service. Those are separate documented steps in the shell.
- **FR-007**: The shell MUST record which design-system version it uses in its dependency
  declarations. The command records nothing else inside the shell: provenance records belong to
  spec 010.

**The shell: structure and local development**

- **FR-008**: The shell MUST be a standalone workspace with a separate web front end, API and
  shared code area, following the `web-business` profile in the constitution's stack table. The
  shell and the toolkit MUST use pnpm workspaces. dependency-cruiser is the boundary tool for
  apps; it joins the shell when spec 005 turns the boundary rules into failing checks. (Decision
  D1 = A, owner, 2026-12-08)
- **FR-009**: The web front end MUST be a React + Vite single-page app, as in the constitution's
  stack table. Next.js is deferred to a later, separate "portal" profile. (Decision D2 = A, owner,
  2026-12-08)
- **FR-010**: The shell MUST include a committed lockfile with pinned dependency versions, and its
  install step MUST refuse to change the lockfile.
- **FR-011**: The shell MUST provide documented one-line steps for install, type-check, lint,
  test, build, local run and container run, each exiting non-zero on failure. For the local run,
  the shell MUST include a compose override that starts only the database and publishes it on
  127.0.0.1 (never on all interfaces), used for local development only. (Analysis U1 = B, owner,
  2026-12-08)
- **FR-012**: The API MUST expose a health endpoint that reports healthy only when the API is up
  and the database is reachable with migrations applied.
- **FR-013**: The shell MUST include a database migration step that runs before the app serves
  requests. With no business tables yet, it only creates the migration bookkeeping. Running it
  again MUST be a no-op.
- **FR-014**: The start page MUST show the app name and the API health status, with loading and
  error states, in Arabic (RTL) and English, with a way to switch language. Automated tests MUST
  prove both languages and both states. Constitution v1.2.0 Principle V requires the states that
  can occur on a screen. Empty and no-permission cannot occur on the start page, which has no data
  and no sign-in, so they are recorded here as not applicable. Specs 006 and 007 add them with the
  first real screens.
- **FR-015**: The shell MUST include at least one unit test for the API, one for the web front
  end, and one end-to-end test that loads the start page and sees "API healthy".
- **FR-016**: Configuration MUST come from environment variables with documented defaults for
  local use. The shell MUST NOT contain secrets or any `.env` file; the README lists every
  variable with its default.

**Container delivery**

- **FR-017**: The shell MUST build into exactly one container image that serves both the web front
  end and the API on one port.
- **FR-018**: The shell MUST include a documented command that starts the app with its database,
  publishes only the app port, applies pending migrations before serving, and keeps database data
  across restarts and rebuilt images. The local development override (FR-011) is never used by
  this command or by CI.
- **FR-019**: The image MUST define a health check that uses the health endpoint (FR-012), MUST
  run as a non-root user, and MUST pin its base image by digest.

**Continuous integration**

- **FR-020**: The shell MUST include a CI pipeline definition for the constitution's CI provider
  that runs, in order: frozen-lockfile install, type-check, lint, tests, image build, and a
  container smoke test that waits for the health check. Any failing step MUST fail the pipeline.
- **FR-021**: The same CI sequence MUST be runnable locally with one documented command, and the
  pipeline definition MUST call that same command, so the two cannot drift apart.

**Design system**

- **FR-022**: The shell MUST consume the design-system packages (tokens, components, page
  patterns, lint config) at one recorded version, only through the packages' public entry points.
  App source MUST NOT contain copies of design-system code.
- **FR-023**: The shell's lint step MUST apply the design-system lint config to the web front end.
  A hard-coded color, an arbitrary utility value or a physical left/right direction in web source
  MUST fail lint. Spec 005 owns rule 8 as a verified architecture check; this spec only wires the
  config in and proves it once per rule kind.
- **FR-024**: The design-system packages MUST be available to the shell without a hosted registry
  or public packages, which are out of v1. At first they MUST live in the toolkit's own
  repository, as separate packages with enforced boundaries. (Decision D5 = A, owner, 2026-12-08)

**Toolkit quality**

- **FR-025**: The toolkit code and templates delivered by this spec MUST carry the bootstrap
  evidence report required by constitution Principle V (typecheck, automated tests, Semgrep with
  no high-severity finding, jscpd) until `codebase verify` exists.
- **FR-026**: A freshly generated shell MUST itself have no high-severity security finding and no
  duplicated block above the project threshold.

### Out of Scope

- Modules, the 12 composition primitives, and any business feature (specs 004 and 006–010).
- Sign-in, organizations, permissions and data screens (spec 006 onward).
- `codebase verify`, architecture rules as failing checks, and duplication or security scanning
  in the shell's CI (spec 005).
- Generated API client and OpenAPI generation (spec 004).
- Module installation, provenance hashes and drift checks (spec 010).
- Any profile other than `web-business`; upgrading an existing shell to a newer template.
- Building the full design system. It stays a separate project (see FR-024 and constitution
  v1.2.0, UI constraints).
- Publishing the toolkit or the design-system packages to any registry.

### Key Entities

- **Profile**: a named, supported app kind. v1 has only `web-business`. It decides which template
  and which design-system packages a new shell gets.
- **App shell**: the folder `codebase new` creates. It holds the workspace, web front end, API,
  migrations, tests, container definition, CI definition and design-system dependencies.
- **Profile template**: the versioned source the shell is generated from. It is part of the
  toolkit and identified by a template version.
- **Design-system package set**: the tokens, components, page patterns and lint config, released
  together under one version.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Starting from an empty folder on a machine with the prerequisites and a filled
  package cache, a person reaches a running shell with a healthy API in 10 minutes or less, using
  only the command and the shell's README.
- **SC-002**: A fresh shell passes 100% of its CI steps on the first run with no edits, on Windows
  (through the documented WSL environment, local CI command) and on Linux (the hosted CI runner,
  SC-003).
- **SC-003**: A fresh shell pushed to a new repository passes the hosted CI pipeline on its first
  run.
- **SC-004**: Two generations with the same inputs are byte-identical in 100% of compared files.
- **SC-005**: The container reports healthy within 60 seconds of start on the reference machine,
  with exactly one host port published.
- **SC-006**: 3 of 3 seeded design-system violations (hard-coded color, arbitrary utility value, physical
  direction) fail lint and name the broken rule.
- **SC-007**: All invalid invocations listed in Edge Cases (non-empty target, each invalid-name
  kind, unknown profile, missing profile) are rejected with a non-zero exit, a clear message and
  zero files written.
- **SC-008**: The shell builds and runs with the toolkit removed from the machine. A search of the
  built image finds 0 references to the toolkit.
- **SC-009**: The bootstrap evidence report for this spec's code and for a fresh shell shows 0
  high-severity security findings and 0 duplicated blocks above the threshold.
- **SC-010**: The implementation fits the roadmap size S (1 engineer-week or less), measured from
  logged hours. If planning shows it will not fit, the spec is split before implementation
  (roadmap SC-003).

## Assumptions

- The constitution's `web-business` stack table is the product's fixed surface for this spec. The
  owner confirmed the three roadmap decisions this spec owns (D1, D2, D5) on 2026-12-08, all as
  option A.
- No design-system packages were found (checked on 2026-12-08: folder names up to four levels deep
  under the owner's projects folder, which holds this project and its siblings; remote
  repositories and design files were not checked). The owner confirmed on 2026-12-08 that none
  exists anywhere else (T002), so this spec also delivers a minimal starter set, just enough for the shell's
  start page and the three lint rules. The full design system stays a separate project
  (constitution v1.2.0, UI constraints).
- The toolkit is run from its own checkout. Publishing the `codebase` command to a registry is out
  of v1. Until it is published, "`codebase new …`" in this spec means
  `node <toolkit>/packages/cli/src/main.ts new …`, run from the folder where the app should be
  created. The shell does not depend on the toolkit after it has been generated.
- **Reference machine** (SC-001, SC-005): the owner's Windows 11 machine with WSL Ubuntu and
  Docker, as used for spec 002. **Filled package cache** (SC-001): the pnpm store already holds
  every package in the shell's lockfile, for example after one earlier install of a shell from the
  same template version.
- The project folder is not under version control yet. The local CI command (FR-021) is the
  evidence for "passes CI" until a repository exists on the CI provider. SC-003 is checked by the
  owner once one does.
- Commands that need a Linux container engine run in the owner's existing WSL environment, as for
  spec 002. No new global installs are assumed.
- Dependency versions are pinned at implementation time. The versions already proven together in
  the spec 002 reference apps are the starting point. No benchmark task, seed or domain code is
  copied into the toolkit.
- The benchmark kit (`benchmark/`) stays a separate workspace and is not changed by this spec.

## Changes Outside This Spec

The owner approved P1–P6 on 2026-12-08. All six were applied the same day as documentation edits.

**P1 – Roadmap 001: record the gate exception.** Approved and applied. The Revision Log has a
2026-12-08 row: 003 was started before G0 by owner decision, and the owner lifted the
implementation block the same day. FR-008 has the exception clause: "…unless the owner records an
exception in the Revision Log; an exception never covers implementation unless it says so."

**P2 – Roadmap 001: Decision Register.** Approved and applied.

- D1: "Resolved (spec 003, 2026-12-08): pnpm workspaces + dependency-cruiser".
- D2: "Resolved (spec 003, 2026-12-08): React + Vite SPA; Next.js later as a separate profile".
- D5: "Resolved (spec 003, 2026-12-08): toolkit repository", with its amendment column changed to
  "Clarification (P4, constitution v1.2.0)".

**P3 – Roadmap 001: exit evidence for 003.** Approved and applied. "Passes CI" now reads "passes
CI (the hosted pipeline once the project has a repository; until then the shell's local CI
command)".

**P4 – Constitution: design-system scope.** Approved and applied in constitution v1.2.0, UI
constraints:

> The design system is a separate project consumed as packages; building it is out of Codebase's
> scope. Until that project ships its packages, Codebase keeps a minimal starter set (tokens, a
> few base components, page patterns, and the lint config) as separate packages inside its own
> repository, with enforced boundaries. Apps consume it only through its package entry points.
> The starter set is replaced, not grown, when the design-system project ships.

**P5 – Constitution: stack table.** Approved and applied in constitution v1.2.0. Workspace row:
"pnpm workspaces + dependency-cruiser (D1 resolved in spec 003)". Web row: "Next.js deferred to a
later portal profile (D2 resolved in spec 003)" was added.

**P6 – Constitution: screen states.** Approved and applied in constitution v1.2.0, Principle V. The
old rule said every screen renders loading, empty, error and no-permission states. It now reads:

> Screens MUST render each of the loading, empty, error, and no-permission states that can occur
> on that screen, in Arabic (RTL) and English, and MUST have tests proving it. A state that cannot
> occur (for example no-permission on a screen without sign-in) MUST be recorded as not applicable
> in the screen's spec.
