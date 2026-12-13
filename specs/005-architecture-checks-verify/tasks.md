---

description: "Task list for 005 Architecture Checks and codebase verify"
---

# Tasks: Architecture Checks and `codebase verify`

**Input**: Design documents from `specs/005-architecture-checks-verify/`

**Prerequisites**: plan.md, spec.md, research.md (with "Plan decisions" D1–D20), data-model.md,
contracts/, quickstart.md. Constitution v1.3.1.

**Tests**: Included. The spec requires them: FR-027 and FR-028 (permanent seeded violations) and
constitution Principle V. Within each phase, tests come before the code they cover and must fail
first.

**Organization**: Grouped by user story. Paths are relative to the repository root. Unit tests run
on Windows and Linux; the end-to-end steps run in WSL in the synced copy
(`bash scripts/sync-wsl.sh`), as in 003, 004 and 004b.

**Task numbers**: T001–T057 are the first task list; T058–T060 were added by the analysis fixes of
2026-12-09 and sit in Phase 2. The order of work is the order on this page, not the number. The
second and third analyses (2026-12-09) changed wording inside tasks only; the count stays 60.

## Markers

- **OWNER**: only the project owner does this task. An agent must not do or simulate it.
- **004 block (FR-007)**: every task from T003 onward waited for T001. The owner recorded the
  exception on 2026-12-09 (T001), so the block is lifted.
- **[UNPROBED]**: research did not run this; the task proves it before other work builds on it.
- **→005b**: spec 005b extends this result.
- Prototypes to start from are in `specs/005-architecture-checks-verify/prototypes/<topic>/`.

## Standing rules for every task

- **Repack before end-to-end tests.** A generated app installs the vendored check package and the
  template's lockfile. After any change to `packages/checks/` or to the template's
  `package.json`, run `node scripts/primitives-release.ts` and `node scripts/template-lock.ts`
  before running end-to-end tests (first done in T058).
- **Pinned tests move with the change.** A task that adds a check-list entry also updates the
  literal id list and the expected step numbers in `packages/cli/tests/shell-ci.e2e.test.ts`, and a
  task that adds a template file updates the expected line count of `node scripts/hash-shell.ts`
  where a test pins it. No pinned test is left failing at the end of a task, with one exception:
  a test task that names the later task which turns it green (T059, T060, T040, and the "write
  first, must fail" tasks). Such a task is ticked only when that later task is done and the test
  passes; until then it stays open.
- **Earlier suites stay green.** The task that ends each Phase 4 group (T027, T030, T034, T038)
  runs the whole end-to-end suite in WSL (003, 004, 004b and 005 so far), not only its new file,
  and is ticked only when all of it passes.
- **The list is valid at every step (D20).** From T010 on, a rule that has no check yet is in the
  list's `notBuilt` with spec `005`, and an entry names only the rules it really checks. The task
  that adds a rule's first check removes that rule's interim entry in the same change. So
  `codebase verify` accepts the list in every phase.
- **Clean up the CI project.** CI and verify build and start things in the compose project
  `<app>-ci`. Every end-to-end file that runs them removes that project's containers, volume and
  image when it ends (`docker compose -p <app>-ci down -v --rmi local --remove-orphans`), not only
  the default project's.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US3, from spec.md

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Clear the gate, record a baseline, and add the check package to the workspace.

- [X] T001 OWNER: mark spec 004 Done by finishing its owner task T062 (hours log), or record in
  `specs/005-architecture-checks-verify/work-log.md` an exception that allows 005 to be implemented
  first. This is the 004 block (roadmap FR-007): T003 onward waits for it.
  Done note: the owner recorded the exception on 2026-12-09 (work-log Decisions; roadmap Revision
  Log). 004's T062 stays open.
- [X] T002 Create `specs/005-architecture-checks-verify/evidence.md` (command, environment, exit
  status, date, result) and add Decisions, Effort log and Follow-ups sections to
  `specs/005-architecture-checks-verify/work-log.md`. Documents only; not blocked by T001.
- [X] T003 Record the baseline in `specs/005-architecture-checks-verify/evidence.md`: toolkit
  `pnpm typecheck` and `pnpm test` (004b count: 377) on Windows and in WSL; the end-to-end suite in
  WSL (004b count: 53); `node scripts/hash-shell.ts` (57 lines); the sha256 of every vendored
  `.tgz` in `templates/web-business/vendor/`.
- [X] T004 Create `packages/checks/package.json` (`@codebase/checks` 0.1.0, `type: module`,
  `exports` `"./eslint"`, `bin` `codebase-check`, peers eslint, dependency-cruiser, jscpd; no
  registry dependency), `packages/checks/bin/codebase-check.mjs` (dispatch by program name,
  `--report <file>`, usage text) and an empty `packages/checks/eslint/index.js`. Add the package to
  `pnpm-workspace.yaml`, a `checks` project to `vitest.config.ts`, and its tests to the root
  `tsconfig.json`.
- [X] T005 Add `checks` as the third package in `scripts/primitives-release.ts` (pack into
  `templates/web-business/vendor/codebase/`, check `template.json` key `checks`), without releasing
  yet.
- [X] T006 [UNPROBED] Prove the package shape in a scratch folder (not in the repository): pack
  `packages/checks`, install the tarball into a freshly generated app as a root dev dependency,
  import `@codebase/checks/eslint` from its `eslint.config.js`, and run `pnpm exec codebase-check`
  from the app root. Record the result in `specs/005-architecture-checks-verify/evidence.md`. If
  the sub-path fails, stop and record the fallback (a second package) in `research.md` before
  continuing.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The check list, the common findings file, the app's runner, and a template that
generated apps can install. Every story needs them.

**⚠️ CRITICAL**: No user story work starts before this phase is complete.

- [X] T007 [P] Write failing tests for the check-list contract in
  `packages/cli/tests/verify-check-list.test.ts`: a valid list loads; refused with
  `INVALID_CHECK_LIST` for unknown `schema`, repeated ids, a `needs` that points forward, an
  undefined tool, and a rule 1 to 12 covered by neither a check nor a `notBuilt` entry (FR-018);
  `NOT_A_TARGET` and `TEMPLATE_TOO_OLD` detection per `contracts/cli-verify.md` (FR-025).
- [X] T008 Implement `packages/cli/src/check-list.ts` (read, validate, target detection) until T007
  passes.
- [X] T009 [P] Write failing tests in `packages/checks/tests/findings-file.test.ts`, then implement
  `packages/checks/lib/findings-file.mjs`: the common findings file of `contracts/check-list.md`
  (sorted, forward-slash paths, one-line messages, `error` field for "could not run").
- [X] T010 Write `templates/web-business/codebase.checks.json` with `schema`, `kind`, `profile`,
  `templateVersion: "4"`, `tools` (node, pnpm, docker, semgrep with `requires` and install hints),
  `notBuilt`, and the 12 entries that need no new check yet: install, build-contracts,
  typecheck-api, generated-current, typecheck-web, lint, unit-tests, image, up, healthy, e2e, down
  (commands, `report` formats and fixed `file` of `exit` entries per `contracts/check-list.md`).
  The Docker and end-to-end entries set `COMPOSE_PROJECT_NAME` to the app's name plus `-ci` and
  `APP_PORT` to `3100` from the start (D7, FR-023). The name is written in the template as the
  token `__APP_NAME__-ci`; in the same task add `codebase.checks.json` to the `substitute` list of
  `templates/web-business/template.json`, so `codebase new` writes the real name (it refuses a
  listed file the template lacks, so both changes go together; no CLI code changes). Both readers
  then read the same literal value. The rule checks are added in Phase 4; until then the list
  stays valid (D20): `notBuilt` holds the entries of `contracts/check-list.md` plus interim
  entries with spec `005` for rules 1, 6, 7, 9 and 10, and each entry names only the rules it
  really checks today (`typecheck-api`: 3, `generated-current`: 5, `lint`: 8).
- [X] T059 Update `packages/cli/tests/shell-ci.e2e.test.ts` to list-driven steps for the 12-entry
  list (owner-approved 003 contract change, FR-024): a step pattern that accepts two digits;
  expected sequences by the rule "0, the entries up to the failing one, then the `always` entries"
  (green `[0..12]`, failing unit test `[0..7, 12]`, missing Docker `[0, 12]`); the ids in the step
  headers equal a literal list in the test and the ids in the app's list; the last line
  `CI passed: steps 0–12.` It fails until T011, T012 and T058 are done; tick it after T058's
  end-to-end run passes it (standing rules).
- [X] T060 Update the container and volume filters of `packages/cli/tests/shell-ci.e2e.test.ts`
  (today the compose project label `acme-portal`) to the CI project `acme-portal-ci`, and its port
  to 3100 (the test no longer passes its own `APP_PORT` to CI; owner answers, 2026-12-09). The
  image changes name with the project: change the image filter from `acme-portal-app` to
  `acme-portal-ci-app`, and make the two `docker compose down ... --rmi local` calls act on the CI
  project, so "no image is built" still proves something and no CI image is left behind. Same
  file as T059: do it right after, and
  tick it with T059 after T058. A generated `acme-portal` whose containers carry the project
  `acme-portal-ci` is also the proof that the app name reached the check list (T010).
- [X] T011 Write failing tests in `packages/cli/tests/app-runner.test.ts` that run the template's
  runner against stub lists in a temporary folder (order, step headers, stop at first failure,
  `always` entries, `--list`, preflight message for a missing tool, entry `env` applied and
  winning over a value the caller set; subset by id: the listed entries run in list order, `needs`
  are not added, an `always` entry runs only when listed, and the preflight checks only the tools
  those entries name), then write
  `templates/web-business/scripts/checks.mjs` (standard library only) until they pass.
- [X] T012 Move the health loop of `templates/web-business/scripts/ci.sh` unchanged into
  `templates/web-business/scripts/wait-healthy.sh`; reduce `scripts/ci.sh` to step 0 plus the
  hand-over to the runner; make the root scripts `typecheck`, `lint` and `test` in
  `templates/web-business/package.json` aliases of the runner, each naming its entries
  (`contracts/check-list.md`; the `typecheck` alias gains `app-loads` when T027 adds it); add
  `.codebase/` to the template's `.gitignore` and `.dockerignore`.
- [X] T058 Interim template release, so generated apps install during the end-to-end tests of
  Phases 3 to 5: add `@codebase/checks` (vendored tarball), dependency-cruiser 18.9.0 and jscpd
  5.4.3 to the dev dependencies of `templates/web-business/package.json`; run
  `node scripts/primitives-release.ts` and `node scripts/template-lock.ts`; set `version: "4"` and
  `checks: "0.1.0"` in `templates/web-business/template.json`; update the pinned tests to the new
  facts (`packages/cli/tests/template-versions.test.ts`: three packages in `vendor/codebase`, the
  list's `templateVersion` equals the template version; `packages/cli/tests/vendor-tamper.e2e.test.ts`:
  seven vendored names; `.codebase` in the skip list of `packages/cli/tests/e2e-helpers.ts`; the
  new scripts in the "change no file" loop of `packages/cli/tests/shell-local.e2e.test.ts`). Record
  any release-age entry the lock refresh adds. Then run the end-to-end suite in WSL: the suites of
  003, 004 and 004b and T059/T060 pass on the interim template (SC-007).
- [X] T013 Scope the import allowlist of `packages/cli/tests/determinism.test.ts` to the files
  behind `codebase new`, and state in `specs/003-app-shell-workspace/contracts/cli-new.md` that
  "starts no process" holds for `codebase new` (owner-approved 003 contract change, FR-024).

**Checkpoint**: a generated app installs, and runs its existing checks from the list through
`scripts/ci.sh` in its own compose project; every earlier end-to-end suite passes.

---

## Phase 3: User Story 1 - One command, one report (Priority: P1) 🎯 MVP

**Goal**: `codebase verify` runs every entry of the app's list and writes the evidence report.

**Independent Test**: In a fresh app, `codebase verify` exits 0, writes both report files, and a
second run gives an identical report outside the run section.

### Tests for User Story 1 (write first, must fail)

- [X] T014 [P] [US1] Runner tests with stub lists in `packages/cli/tests/verify-run.test.ts`:
  passed; failed; tool missing; wrong tool version; timeout (process tree stopped); unreadable
  output; exit 0 with failing findings → could not run; blocked by `needs`; `always` entries run;
  keeps going after a failure; interrupt, driven through the runner's own stop call and not a real
  signal (so it runs on Windows too): the running tool's process tree is stopped, the remaining
  entries are skipped, the `always` entries still run (FR-002, FR-003, FR-004, SC-004, D8).
- [X] T015 [P] [US1] Adapter tests on recorded tool output in
  `packages/cli/tests/verify-findings.test.ts` with fixtures in
  `packages/cli/tests/fixtures/tool-output/`, for the six formats: tsc (including the "policy is
  missing" continuation line mapped to rule 3), eslint with rule metadata (`arch/*` → its rule,
  `ds/` → 8, others `lint`), vitest, playwright, the common findings file, and `exit` (one finding
  at the entry's fixed file, line 1). Every finding has a rule or label, a file and a line
  (SC-005).
- [X] T016 [P] [US1] Fingerprint tests in `packages/cli/tests/verify-fingerprint.test.ts`: files
  ignored by the root `.gitignore`, `.git/` and `.codebase/` are left out; the line format matches
  `sha256sum`; same result on Windows and Linux for the same bytes (FR-022).
- [X] T017 [P] [US1] Report tests in `packages/cli/tests/verify-report.test.ts`: key order of
  schema v1; toolkit, template and tool versions present (FR-020); rules table for template
  version 4 with the rule 8 note and the "not built yet" rows (FR-012, FR-018,
  `contracts/evidence-report.md`); two builds from the same results are identical outside `run`; no
  absolute path or date outside `run`; Markdown split at "Run details"; files written by rename;
  old report removed first (FR-019, FR-021).
- [X] T018 [P] [US1] Command tests in `packages/cli/tests/verify-command.test.ts`: `--affected` and
  `--drift` are usage errors naming specs 012 and 010 (FR-005); a positional argument is a usage
  error; target errors write nothing; `--json` prints exactly one line on every path; exit statuses
  0, 2, 4, 5 (FR-001); a fingerprint change during the run fails the result; an interrupted run
  (same stop call as in T014) writes no report file, exits 5 and, with `--json`, prints one line
  with the code `INTERRUPTED` (D8, `contracts/cli-verify.md`). Update
  `packages/cli/tests/args.test.ts` for the new help line.

### Implementation for User Story 1

- [X] T019 [US1] Implement `packages/cli/src/run-checks.ts` (no shell, Windows command shims,
  timeout with process-tree stop, `needs`, `tools`, `always`, entry `env`, interrupt handling per
  D8) until T014 passes.
- [X] T020 [P] [US1] Implement `packages/cli/src/findings.ts` (the six adapters) until T015 passes.
- [X] T021 [P] [US1] Implement `packages/cli/src/fingerprint.ts` until T016 passes (the prototype's
  `fingerprint.exclude` list field is not carried over: nothing uses it).
- [X] T022 [US1] Implement `packages/cli/src/report.ts` (schema v1, rules table, Markdown, atomic
  write) until T017 passes.
- [X] T023 [US1] Implement `packages/cli/src/verify.ts` and dispatch `verify` in
  `packages/cli/src/main.ts` (usage text, error codes, exit statuses) until T018 passes.
- [X] T024 [US1] End-to-end test `packages/cli/tests/verify.e2e.test.ts` (WSL): in a fresh app
  verify exits 0, both report files exist, the rules table matches the app's list as it stands
  (every rule an entry names is passed; every `notBuilt` entry is "not built yet" with its spec,
  the interim ones of spec 005 included, D20), and a second run is identical outside the run
  section (SC-002, SC-003) [UNPROBED: first real run of the Docker entries under verify]. The
  literal table of the contract is checked on the final list in T042. One more case: an interrupt
  signal sent while the app's containers are up leaves no report, exits 5, and the cleanup entry
  has removed the CI containers and volume [UNPROBED].

**Checkpoint**: User Story 1 works on the checks that exist before this spec.

---

## Phase 4: User Story 2 - Each rule fails the build when broken (Priority: P1)

**Goal**: Rules 1, 3, 5, 6, 7, 9, 10 fail when broken; rule 8 runs as it is; silencing fails.

**Independent Test**: Every case of `contracts/seeded-violations.md` (24 cases) fails its owning
check naming the rule and file, and passes once removed.

### Shared test support

- [X] T025 [US2] Write `packages/cli/tests/seeded-helpers.ts`: generate an app; add a second module
  (`tasks`, server and web sides) that imports `system` only through `server/public.ts` and
  `web/public.ts` (the helper adds those two public entries), so the clean baseline proves the
  allowed path of rule 1; plant and remove a case; run one check two ways: through
  `node scripts/checks.mjs <id>` for the exit status the app's CI sees, and through the toolkit's
  runner module and adapters (`run-checks.ts` and `findings.ts` from T019 and T020, one entry with
  its `report` arguments, no full verify run) for the findings with their rule label, file and
  line (D11); the helper runs an entry's `needs` first; and a helper that builds marker and
  security-pattern texts from pieces at run time (never literal in the toolkit).

### Rule 3 and rule 5 (a)

- [X] T026 [P] [US2] Failing end-to-end tests in `packages/cli/tests/seeded-rule3.e2e.test.ts`:
  r3-type (typecheck-api names rule 3), r3-suppressed (app-loads names rule 3 and the operation's
  file; two plants: behind a type-suppression comment, and behind a cast), r5-stale
  (generated-current names rule 5 at the generated client) (FR-007, FR-009 a).
- [X] T027 [US2] [UNPROBED] Implement `packages/checks/lib/app-loads.mjs` with unit tests in
  `packages/checks/tests/app-loads.test.ts` (loads the built app of the folder it is given; "a
  policy is required" becomes a rule 3 finding at the operation's file, fallback the app definition
  file); add the `app-loads` entry (run from the app root as `codebase-check app-loads apps/api`)
  and the `needs` of `generated-current` to `templates/web-business/codebase.checks.json` (D3),
  and `app-loads` to the `typecheck` alias of `templates/web-business/package.json`, until T026
  passes and the whole end-to-end suite still passes (standing rules).

### Rules 1, 6, 7 and the import half of rule 5 (dependency-cruiser)

- [X] T028 [P] [US2] Failing end-to-end tests in
  `packages/cli/tests/seeded-boundaries.e2e.test.ts`: the clean baseline passes with `tasks`
  importing `system` through both public entries; r1-server, r1-web, r5-server-import (source and
  a web test), r6-client-value (two plants: a value from the generated client, and a request
  library from the config's list; a type-only import passes), r7-http, r7-ui (FR-006, FR-009 d,
  FR-010, FR-011).
- [X] T029 [US2] Add `templates/web-business/.dependency-cruiser.cjs` from
  `prototypes/boundaries/.dependency-cruiser.cjs` with three changes (D2): the HTTP list of rule 7
  widened to the lint plugin's; type-only imports of the generated client allowed for web modules;
  the prototype's rule for the framework import outside the server entry removed (lint owns it).
- [X] T030 [US2] Implement `packages/checks/lib/boundaries.mjs` with unit tests on recorded output
  in `packages/checks/tests/boundaries.test.ts` (rule number from the rule name; line looked up
  from the import specifier; no `node_modules` path in findings; 0 modules or TypeScript
  unavailable is an error); add the `boundaries` entry (rules 1, 5, 6, 7) to the check list and
  remove the interim `notBuilt` entries of rules 1, 6 and 7 (D20) until T028 passes and the whole
  end-to-end suite still passes (standing rules).

### Rule 5 (b, c, d), rule 6 page content, silencing comments (lint plugin)

- [X] T031 [P] [US2] Port the prototype's rule cases to failing unit tests in
  `packages/checks/tests/eslint/` (one file per rule: no-direct-request, no-handwritten-route,
  no-page-types, page-content, no-silencing), plus a test that no config of the plugin sets a core
  ESLint rule (FR-012).
- [X] T032 [US2] Implement the five rules in `packages/checks/eslint/index.js` from
  `prototypes/lint-plugin/eslint-plugin-arch/` (namespace `arch`, rule number in rule metadata,
  `configs.recommended`; no location rule: →005b) until T031 passes.
- [X] T033 [P] [US2] Failing end-to-end tests in `packages/cli/tests/seeded-lint.e2e.test.ts`:
  r5-request, r5-client, r5-route, r5-page-type, r6-page-content, r8-hex, r8-arbitrary,
  r8-physical, r8-and-r5-same-line, s-lint (FR-009 b to d, FR-010, FR-012, FR-017).
- [X] T034 [US2] Update `templates/web-business/eslint.config.js` (spread the plugin's configs
  last, `noInlineConfig`) and the `lint` entry in `templates/web-business/codebase.checks.json`
  (its `report`, and its `rules` now 5, 6 and 8) until T033 passes and the whole end-to-end suite
  still passes (standing rules): `packages/cli/tests/shell-lint.e2e.test.ts`, and the suites of 003,
  004 and 004b whose generated pages and features must now pass the new lint rules.

### Rules 9 and 10 and the silencing search

- [X] T035 [P] [US2] Failing end-to-end tests in `packages/cli/tests/seeded-scans.e2e.test.ts`:
  r9-copy, r10-high (in source and in a test), s-dup, s-scan, s-ignore-file (FR-013, FR-014,
  FR-017).
- [X] T036 [P] [US2] Add `templates/web-business/.jscpd.json` (research R5 values; its report
  output under `.codebase/`, as every file a check writes); implement
  `packages/checks/lib/duplication.mjs` with unit tests on recorded reports in
  `packages/checks/tests/duplication.test.ts` (clean, clones, tool error, stale report).
- [X] T037 [P] [US2] Copy the frozen rule file to `templates/web-business/config/semgrep-rules.yml`
  (byte copy; the benchmark file is only read), pin its sha256 in
  `packages/cli/tests/template-versions.test.ts`, and add `templates/web-business/.semgrepignore`;
  implement `packages/checks/lib/security.mjs` with unit tests on recorded output in
  `packages/checks/tests/security.test.ts` (missing tool, wrong version, scan error, highest
  severity fails, lower severities listed).
- [X] T038 [US2] Implement `packages/checks/lib/silencing.mjs` with unit tests in
  `packages/checks/tests/silencing.test.ts` (markers in any file type, the scanner's own flag name
  does not match, nested ignore files); add the `duplication`, `security` and `silencing` entries
  to the check list and remove the interim `notBuilt` entries of rules 9 and 10 (D20) until T035
  passes and the whole end-to-end suite still passes (standing
  rules).
- [X] T039 [US2] Size checkpoint: compare the work packages finished so far with the plan's size
  table, using the dates in the timeline of `specs/005-architecture-checks-verify/work-log.md` (and
  the owner's logged hours, if any). If the projection exceeds 10 days, stop and ask the owner
  whether to apply the cut (the silencing text search) or continue.

**Checkpoint**: every rule in scope fails its seeded cases through the app's own runner, with the
right rule label in the findings.

---

## Phase 5: User Story 3 - The app's own CI enforces the same rules (Priority: P1)

**Goal**: The app's CI runs the full list from its own files, in its own compose project and port.

**Independent Test**: A fresh app's `bash scripts/ci.sh` passes steps 0 to 17; a seeded violation
for each of the 8 steps that own a rule fails at that step; no toolkit reference exists in the app.

### Tests for User Story 3 (write first)

T040 and T043 must fail first. T041 and T042 may pass as soon as they are written, because Phase 4
has already added every rule check; that is expected.

- [X] T040 [US3] Bring `packages/cli/tests/shell-ci.e2e.test.ts` to the final 17-entry list: green
  `[0..17]`, failing unit test `[0..12, 17]`, missing Docker `[0, 17]`, the literal id list of
  `contracts/check-list.md`, and `CI passed: steps 0–17.` (the entries were added to this test one
  group at a time in Phase 4; this task checks the final literal list against the contract). It is
  ticked after T044.
- [X] T041 [P] [US3] End-to-end tests in `packages/cli/tests/seeded-ci.e2e.test.ts`: for each of
  the 8 check steps that own a rule (typecheck-api, app-loads, generated-current, lint, boundaries,
  duplication, security, and silencing, which owns the silencing label), one seeded case makes
  `bash scripts/ci.sh` fail at that step and the cleanup step still runs (FR-027, SC-001).
- [X] T042 [P] [US3] End-to-end tests in `packages/cli/tests/ci-equals-verify.e2e.test.ts`:
  `node scripts/checks.mjs --list` equals the report's commands in order (FR-023); a clean run's
  rules table equals the literal table of `contracts/evidence-report.md`, with no entry of spec
  005 left (SC-002, D20); one verify run with three seeded cases reports all three and exits 5;
  with the scanner hidden from the path the security check is "could not run" and the other checks
  still run (SC-004).
- [X] T043 [P] [US3] [UNPROBED] End-to-end test in `packages/cli/tests/ci-compose.e2e.test.ts`:
  with the app started by the developer's own compose project (the test passes it a port of its
  own through `APP_PORT`, not 3000 and not 3100), a CI run and a verify run each pass on port 3100 and leave the developer's containers and volume in place; with port
  3100 taken by another process, CI fails at the `up` step, the output names the port, and the
  cleanup step still runs (FR-023).

### Implementation for User Story 3

- [X] T044 [US3] Complete `templates/web-business/codebase.checks.json` to the 17 entries of
  `contracts/check-list.md` (order, `needs`, timeouts per D13, the `up` entry's message naming
  port 3100, and a `notBuilt` equal to the contract's, with no entry of spec 005) until T040 to
  T043 pass.
- [X] T045 [US3] Add the pinned Semgrep install step to
  `templates/web-business/.github/workflows/ci.yml`, reading the version from
  `tools.semgrep.requires`, and assert that line in `packages/cli/tests/shell-ci.e2e.test.ts`
  (FR-024).
- [X] T046 [US3] Confirm `packages/cli/tests/shell-independent.e2e.test.ts` passes unchanged on the
  final template (no toolkit reference in the app), and that the helpers updated in T058 still
  match the final file list (SC-007).
- [X] T047 [US3] Rewrite the sections "Files the shell guarantees", "Root scripts" and "CI steps"
  of `specs/003-app-shell-workspace/contracts/shell-layout.md` for template version 4 (the compose
  project and port of CI included), replacing the note of 2026-12-09 (owner-approved, FR-024).

**Checkpoint**: all three stories work together on a fresh app.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Final release of template version 4, documents, evidence, review, cleanup.

- [X] T048 [P] Update `templates/web-business/README.md` (Semgrep prerequisite; an "Architecture
  checks" section with rule, check and config file; exceptions go in configuration; public entries
  `server/public.ts` and `web/public.ts`; known limits of the checks; tests beside source are not
  exempt; CI and verify use their own compose project and the fixed port 3100, one run per machine
  at a time; the report folder) without
  spelling the ignore markers, and the root `README.md` (package table, release order,
  `codebase verify` usage, exit status 5).
- [X] T049 Final release of template version 4 (FR-025): run `node scripts/primitives-release.ts`
  and `node scripts/template-lock.ts` on the final sources, and bring every pinned test to the
  final values (`packages/cli/tests/template-versions.test.ts`, the vendored names in
  `packages/cli/tests/vendor-tamper.e2e.test.ts`, the hash line count).
- [X] T050 Run and record in `specs/005-architecture-checks-verify/evidence.md`: Windows
  `pnpm typecheck`, `pnpm test`, `node scripts/hash-shell.ts`; WSL `pnpm test:e2e` (all suites of
  003, 004, 004b and 005) and the hash comparison with Windows; and the time of one
  `codebase verify` run on a fresh app with the complete list, against 5 minutes (SC-006, SC-007).
- [X] T051 Record the bootstrap evidence (FR-029, SC-009) in
  `specs/005-architecture-checks-verify/evidence.md`: Semgrep (0 high) and jscpd (0 hand-written
  clones) for the toolkit, as in 004b; and the Markdown summary of a fresh app's verify report.
- [X] T052 Record in `specs/005-architecture-checks-verify/work-log.md`: the release-age facts for
  the new packages; follow-ups for 005b (silencing in style sheets, the location rule, a
  list-integrity note in the report); that 003's T041 and T055 now run against template version 4.
- [X] T053 Run an independent review of the 005 changes, fix every confirmed finding with a test
  that fails without the fix, and repeat T049 and T050 if package or template source changed.
- [X] T054 Clean up in WSL: remove the containers, volumes, images and scratch folders this work
  made; leave the owner's other local containers untouched; confirm no scratch
  folder is left under `packages/`.
- [X] T055 OWNER: decide proposals P1, P2, P3 and P5 of `specs/005-architecture-checks-verify/spec.md`.
  Done note: the owner approved them, and the determinism wording for run details, on 2026-12-09;
  applied as constitution v1.3.0 (Sync Impact Report in `.specify/memory/constitution.md`; roadmap
  Revision Log).
- [ ] T056 OWNER: run the hosted CI workflow of a generated app once, with the Semgrep install
  step (with 003's owner task T041), and record the result.
- [ ] T057 OWNER: log the hours for 005 in the effort log of
  `specs/005-architecture-checks-verify/work-log.md` and compare them with size M (SC-008).

---

## Dependencies & Execution Order

- **Phase 1**: T001 gates T003 onward; T002 is not blocked. T004 → T005 → T006.
- **Phase 2** needs Phase 1, in the order written: T007 → T008; T009 independent; T010 → T059 →
  T060 (tests, failing) → T011 → T012 → T058 (interim release; T059 and T060 pass) ; T013
  independent.
- **Phase 3 (US1)** needs Phase 2. Tests T014–T018 first; T019–T021 in parallel; then T022, T023,
  T024.
- **Phase 4 (US2)** needs Phase 2, T006 and, from Phase 3, T019 and T020: the seeded cases run a
  check through the app's runner for its exit status, and through the toolkit's runner module and
  adapters for the rule label (T025). T025 first; then four groups (T026–T027; T028–T030;
  T031–T034; T035–T038) whose code files differ, but each adds entries to the same check list and step-list test, so entries
  are added one group at a time, each followed by a repack (standing rules). T039 last.
- **Phase 5 (US3)** needs Phases 3 and 4 (T042 uses verify; T041 uses every rule check).
- **Phase 6** needs all stories. T049 before T050; T053 may repeat T049–T050; T056–T057 last.

### Parallel examples

```text
US1 tests:   T014, T015, T016, T017, T018 (five test files)
US1 code:    T020, T021 beside T019
US2 tests:   T026, T028, T031, T033, T035 (five test files)
US2 code:    T036 and T037 (different check programs and config files)
```

T036 and T037 both add template files, so both change the pinned line count of
`node scripts/hash-shell.ts`: update that one number once, after both.

## Implementation Strategy

- **MVP**: Phases 1 to 3. `codebase verify` then reports on the checks an app already has (types,
  generated files, lint, tests, end-to-end), which already replaces most of a hand-written report.
- **Then** Phase 4 rule by rule (each group is shippable on its own), the size checkpoint, Phase 5,
  and the final release in Phase 6.
- **Counts**: 60 tasks: Setup 6, Foundational 10, US1 11, US2 15, US3 8, Polish 10. Owner tasks:
  T001 (done), T055 (done), T056, T057.
