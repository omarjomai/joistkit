---

description: "Task list for 005b Remaining Rule Checks and Verify on the Toolkit"
---

# Tasks: Remaining Rule Checks and Verify on the Toolkit

**Input**: the design documents in `specs/005b-rule-checks-toolkit-verify/`.

**Prerequisites**:
- `plan.md`
- `spec.md`
- `research.md` (plan decisions E1–E16; owner answers in section 4)
- `data-model.md`
- `contracts/`
- `quickstart.md`
- Constitution v1.3.1

**Tests**: included. The spec requires them through FR-014 and FR-017 (permanent seeded violations)
and constitution Principle V. Within a phase, a test is written before the code it covers and must
fail first.

**Organization**:
- Tasks are grouped by user story.
- Paths are relative to the repository root.
- Unit tests run on Windows and Linux.
- End-to-end steps run in WSL, in the synced copy (`bash scripts/sync-wsl.sh`), as in 003 to 005.
- The prototypes to start from are in `specs/005-architecture-checks-verify/prototypes/<topic>/`,
  except two files saved in this spec's `prototypes/` (`rule4/typed4.js`, `rule8/cases.mjs`; see
  its README).

**Revision 2026-12-10**: rewritten after the owner's answers (Q1, OQ1, OQ2, 5 and 6, all option a)
and the fixes of the first analysis. Tasks are renumbered; 57 became 59 (the two OQ1 tasks).

**Revision 2 (2026-12-10)**: the fixes of the second analysis (owner answer 9a), with rule 4 split
into "static guard" (this spec) and "isolation test" (not built yet, spec 006). The size checkpoint
moved before US3 (finding M3): the checkpoint, numbered T037 before, is now T026, and the old T026
to T036 are now T027 to T037. Still 59 tasks.

## Markers

- **OWNER**: only the project owner does this task. An agent must not do it or simulate it.
- **005 block (FR-007)**: every task from T003 on waits for T001.
- **[UNPROBED]**: no one has run this yet. The task proves it, and records the result in
  `evidence.md`, before other work builds on it. If the proof fails, stop and report to the owner
  with the fallback that `research.md` names.

## Standing rules for every task

- **Repack before end-to-end tests.** After any change to `packages/checks/`, to the design-system
  packages, or to a template `package.json`:
  - run `node scripts/primitives-release.ts` (and `pnpm ds:release` for design-system changes);
  - then run `node scripts/template-lock.ts`;
  - only then run end-to-end tests.

  Read the lockfile diff that `template-lock` prints. A new release-age exclusion in
  `pnpm-workspace.yaml` is stopped and reported, never accepted silently.
- **Pinned tests move with the change.** A task that adds a check-list entry updates, in the same
  change, the literal id list and step sequences in `packages/cli/tests/shell-ci.e2e.test.ts`, and
  the tests that read the runner's last line. The runner computes that line from the list length,
  so `templates/web-business/scripts/checks.mjs` is not edited.

  A task that adds a template file updates the pinned line count of `node scripts/hash-shell.ts`.
  A task that changes what the check package exports updates, in the same change, the pins of
  `packages/checks/tests/eslint/plugin.test.ts` that it breaks; each such task names them (research
  E4: T004, T013, T016, T031, T035). The design-system pins of that file are the one planned
  exception: the 0.3.0 export breaks them in T027, which names them as expected to fail, and T029
  moves them.
  The only exception is a "write first, must fail" test task. It names the task that turns it green,
  and it is ticked only when that test passes.
- **The list is valid at every step.** In template version 5, as long as a rule's check is not
  built, the rule stays in `notBuilt` with spec `005b` (rule 4, rule 11, `locations`). The task that
  adds the check removes that entry in the same change; for rule 4 it replaces it with the part
  entry `{ "rule": "4", "part": "isolation test", "spec": "006" }` (research E16). A test pins that
  the released version 5 list has no `005b` entry and exactly four `notBuilt` entries (T051).
- **Contracts of 003 and 005 are edited in place** (owner answer Q1 a), in the change that alters
  what they describe. T050 checks that every one of them is current.
- **Earlier suites stay green.** The last task of each user story runs the whole end-to-end suite in
  WSL (003, 004, 004b, 005 and 005b so far), and is ticked only when all of it passes.
- **No weakening.** No test or check is weakened to pass. A false positive is fixed in the rule, or
  handled by an `arch.exception(...)` with a reason, and recorded in `evidence.md`.
- **Clean up.** Every end-to-end file that runs CI or verify removes the `<app>-ci` compose
  project's containers, volume and image when it ends. Leave other containers alone.
- **Tags.** Every new seeded test title carries its tag, `[rule N]` or `[locations]`, naming the row
  label the case asserts (`contracts/toolkit-verify.md`). A case whose only finding is `silencing`
  carries no tag, because `silencing` has no row; `s-css-disable` carries `[rule 8]`.
- **Rule 11 runs on a built app.** A test or step that plants a rule 11 seed builds the API before
  running `constraints` and expects exit 1, never 2 (`contracts/seeded-violations.md`). The
  stale-build rule leaves `<api-folder>/src/generated/**` out, so `pnpm gen:api` leaves the build
  current (`contracts/constraints-check.md`).

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [ ] T001 OWNER: lift the FR-007 block. Owner answer 6a (2026-12-10): implementation waits until 005 is Done, that is, 005's owner tasks T056 and T057 are done and 005 is marked Done in `specs/001-v1-roadmap/spec.md`. No exception is recorded. Nothing below starts before this.
- [X] T002 OWNER: answer the open decisions. Answered on 2026-12-10, all option a, and recorded in the Decisions table of `specs/005b-rule-checks-toolkit-verify/work-log.md`, in research section 4 and in the spec's Clarifications:
  - **Q1**: edit the contracts of 003 and 005 in place (standing rule above; T050).
  - **OQ1**: a rule row that was never actually checked reads "could not run" (FR-019; T008, T009).
  - **OQ2**: a Windows test for Ctrl-C and signal handling, or the recorded limit with evidence (FR-020; T049).
- [ ] T003 Create `specs/005b-rule-checks-toolkit-verify/evidence.md` with the bootstrap evidence table (command, exit status, date). Record the baseline on the current tree as row 1:
  - Windows: `pnpm typecheck` and `pnpm test`;
  - WSL: typecheck, unit tests and the whole end-to-end suite.

---

## Phase 2: Foundational (blocks every user story)

- [ ] T004 Bump `@codebase/checks` to 0.2.0:
  - `packages/checks/package.json`;
  - `templates/web-business/template.json` (`"checks": "0.2.0"`);
  - the `file:` paths in `templates/web-business/package.json`;
  - the pins in `packages/cli/tests/template-versions.test.ts`;
  - the plugin's `meta.version` in `packages/checks/eslint/index.js`, and its pin `{ name: '@codebase/checks', version: '0.1.0' }` in `packages/checks/tests/eslint/plugin.test.ts`, to 0.2.0;
  - the package description, which names spec 005b.
- [ ] T005 Template version 5:
  - `templates/web-business/template.json` `"version": "5"`;
  - `templates/web-business/codebase.checks.json` `"templateVersion": "5"`, with `notBuilt` still holding rule 4, rule 11 and `locations` (spec `005b`);
  - the version pin in `packages/cli/tests/template-versions.test.ts`;
  - the version text in `templates/web-business/README.md`.
- [ ] T006 [P] Write failing unit tests in `packages/cli/tests/verify-report.test.ts`:
  - when a list's entry names the label `locations`, the report has a `locations` row after rule 12;
  - its result follows the numbered-row rule;
  - it is no longer counted as not built;
  - the Markdown rules table shows it.

  Turned green by T007.
- [ ] T007 Add rows for checked labels outside 1 to 12 to `ruleRows` and to the Markdown table in `packages/cli/src/report.ts` (research E12).
- [ ] T008 [P] Write failing unit tests for never-checked rows (owner answer OQ1 a, research E15) in `packages/cli/tests/verify-report-unchecked.test.ts`:
  - a lint entry with an `eslint/fatal` finding and no rule 4 finding: the rule 4, 5, 6, 8 and `locations` rows read `could-not-run`;
  - the same entry with a rule 5 finding as well: rule 5 `failed`, the others `could-not-run`;
  - a lint entry that failed only with rule 5 findings: rule 5 `failed`, rules 4, 6, 8 and `locations` `passed`;
  - a vitest entry with a `suite-failed` finding: every rule row it decides reads `could-not-run`;
  - a vitest entry with a `suite-failed` finding and a failing finding for one of its rules: that rule `failed`, every other rule row of the entry `could-not-run` (the one row rule of `data-model.md`, finding H2);
  - the summary counts and the Markdown table follow.

  Turned green by T009.
- [ ] T009 Implement the never-checked condition in `ruleRows` of `packages/cli/src/report.ts`, as `data-model.md` "The row rule" orders it. In the same change, edit in place the row rule of `specs/005-architecture-checks-verify/contracts/evidence-report.md` ("A rule's result is …"): a check that could not check a file (`eslint/fatal`, `suite-failed`) makes every row it decides "could not run" unless failed. Update this spec's `data-model.md` if the wording moved. The report schema does not change.
- [ ] T010 [P] Write failing unit tests for exceptions (FR-003, research E3, finding M4):
  - in `packages/checks/tests/eslint/exception.test.ts`, for `arch.exception({ rule, files, reason })`: the block's name, files and rule; an empty `rule`, empty `files` or empty `reason` throws;
  - in `packages/checks/tests/eslint/no-silencing.test.ts`, for the branch of `arch/no-silencing` on the lint configuration: in `eslint.config.js`, an object literal whose `rules` sets a rule to `"off"`, `0`, `"warn"`, `1` or `["off", …]` fails at its line as `arch/no-silencing`; a block that sets a rule to `"error"` passes; `arch.exception(...)`, `ds.scoped(...)` and `ds.tokenFiles(...)` calls pass; the same object literal in `apps/web/src/x.ts` passes; the template's own `eslint.config.js` passes.

  Turned green by T011.
- [ ] T011 Implement `exception` in `packages/checks/eslint/index.js` and its type in `packages/checks/eslint/index.d.ts`, and the lint-configuration branch of `arch/no-silencing` (research E3, `contracts/lint-rules.md`). From this change on, 005's way of writing an exception (a block written by hand "with a comment that says why") fails, so in the same change:
  - `templates/web-business/README.md`: the exceptions paragraph says a lint exception is an `arch.exception({ rule, files, reason })` entry in `eslint.config.js`, and that a block written by hand fails;
  - `templates/web-business/eslint.config.js`: the sentence of the header comment about exceptions says the same (the rest of the file changes in T027);
  - edit in place `specs/005-architecture-checks-verify/contracts/check-list.md`, section "Lint configuration": "Exceptions are config blocks in this file with a reason" becomes "Exceptions are written with `arch.exception({ rule, files, reason })`; a block written by hand that sets a rule off or to a warning fails as `silencing`".
- [ ] T012 Interim release:
  - `node scripts/primitives-release.ts` and `node scripts/template-lock.ts`;
  - update the hash-shell line count where it is pinned;
  - run the whole end-to-end suite in WSL on template version 5 (still 17 entries);
  - record it in `evidence.md`.

**Checkpoint**: template version 5 builds, generates and passes CI with 005's checks, and verify
accepts its list. The report reads "could not run" for a rule that was never checked. An exception
written by hand in the lint configuration fails.

---

## Phase 3: User Story 1 - Tenant tables only through the scoped access (P1)

**Goal**: rule 4's static guard fails the lint step, naming the file and the line, without running
the app. The isolation test stays spec 006's, listed as not built yet (research E16).

**Independent test**: in a fresh app, a raw read and a raw write of a tenant table each fail as
rule 4. The scoped access passes.

- [ ] T013 [US1] [UNPROBED] Prove the typed rule inside the packed check package (research E2):
  1. Copy the prototype `specs/005b-rule-checks-toolkit-verify/prototypes/rule4/typed4.js` (saved there; sha256 in its README) unchanged into `packages/checks/eslint/rules/tenant-access.js`.
  2. Register the rule as `arch/tenant-access` and add a typed block (`parserOptions.projectService`) for `apps/api/src/**/*.ts` to `configs.recommended`.
  3. In the same change, the pins of `packages/checks/tests/eslint/plugin.test.ts` that this breaks (research E4, finding M1): `LABELS` gains `'tenant-access': '4'` (so "exactly five rules" becomes six, and `IDS` follows); the allowed keys of a config object gain `languageOptions` (the typed block); the table of which rule is on for which file gains `tenant-access` on the API source files (not on `generated/**` or the test folders).
  4. Repack, generate an app in WSL, plant the `r4-raw-read` seed (`contracts/seeded-violations.md`).
  5. Run `pnpm exec eslint .`.

  Expected: one rule 4 finding, and the clean app passes. Record the result.
- [ ] T014 [P] [US1] Write the 56-case matrix as typed RuleTester tests in `packages/checks/tests/eslint/tenant-access.test.ts`, from `specs/005-architecture-checks-verify/prototypes/rule4/matrix`:
  - 22 direct forms, 26 evasions, 8 legitimate uses, and the canary cases;
  - a small fixture project in `packages/checks/tests/fixtures/tenant/`;
  - the e24 case (cast through `unknown`) is asserted as a known pass, with a comment naming the accepted limit.

  Turned green by T015.
- [ ] T015 [US1] Finish `arch/tenant-access` in `packages/checks/eslint/rules/tenant-access.js` (`contracts/lint-rules.md`):
  - `docs.codebaseRule: '4'`;
  - messages start with `rule 4:`;
  - the `sql` tag is recognised by type, not by name;
  - the schema-file pattern (`<module>/server/schema.ts`) and the module-folder pattern are constants in the rule, with no rule options (constitution VIII); a test pins that the rule's `meta.schema` accepts no options.
- [ ] T016 [US1] In the typed block of `packages/checks/eslint/index.js`, set the five `@typescript-eslint/no-unsafe-*` rules to error, and leave out the generated and test folders. In `packages/checks/tests/eslint/plugin.test.ts`, change 005's test "every config object switches on arch rules as errors, and nothing else" to allow exactly these five by name.
- [ ] T017 [US1] Template (rule 4 in two parts, research E16; if spec 006's template release landed first, start from its list: keep its `isolation` check, replace its `notBuilt` entry `{ "rule": "4", "part": "static guard", "spec": "005b" }` by the lint entry's rule 4 and drop `ruleInfo.4.part`, so one rule 4 row covers both parts, and the steps below that add the `isolation test` part entry do not apply; the pins of T051 and T053 then read three `notBuilt` entries):
  - add `"4"` to the lint entry's `rules` in `templates/web-business/codebase.checks.json`;
  - replace the `notBuilt` entry for rule 4 (spec `005b`) with the part entry `{ "rule": "4", "part": "isolation test", "spec": "006" }`;
  - add `ruleInfo.4` with the part `"static guard"` and the note (`contracts/app-checks-v5.md`);
  - add a rule 4 section to `templates/web-business/README.md`: what it catches, its limits, its false positives, that the per-endpoint isolation test is spec 006's, and how to write an exception with `arch.exception`, one excepted query per file (a block written by hand fails).

  In the same change, edit in place (owner answer Q1 a; plan, "Owner answers"):
  - `specs/005-architecture-checks-verify/contracts/check-list.md`: the lint entry gains rule 4; in `notBuilt`, rule 4 (005b) becomes rule 4 part "isolation test" (006); `ruleInfo.4` part "static guard" and its note;
  - `specs/005-architecture-checks-verify/contracts/evidence-report.md`: `rules[]` says rules 3 and 4 have two rows each; add the section "Rules table in template version 5", a copy of version 4's table with rule 4 as two rows: "4 (static guard)" from `lint`, with its note, and "4 (isolation test)", not built yet, spec 006.

  Then repack and relock. Check that the clean generated app passes lint, and that 004's notes fixture module, added to an app, passes too.
- [ ] T018 [US1] Write `packages/cli/tests/seeded-rule4.e2e.test.ts` with the cases `r4-raw-read`, `r4-raw-write`, `r4-scoped-passes`, `r4-exception`, `r4-silenced` and `r4-exception-by-hand` (`contracts/seeded-violations.md`). Each is tagged `[rule 4]` except `r4-exception-by-hand`, whose only finding is `silencing` (no tag):
  - each runs through the app runner (exit status);
  - and through the runner module (rule label); the report's rule 4 (isolation test) row stays "not built yet".

  No new CI run: 005's lint-step CI run already covers the lint step (one CI run per check step, FR-017). Run the whole end-to-end suite in WSL.

**Checkpoint**: rule 4's static guard is checked. The report's "4 (static guard)" row is "passed" on
a clean app, with its note, and "4 (isolation test)" is not built yet (spec 006).

---

## Phase 4: User Story 2 - Declared invariants exist in the database (P1)

**Goal**: rule 11 fails when migrations do not create a declared constraint, or when
`db:generate` would write a migration. It names the entity and the field where a finding concerns
one (otherwise the table, and the migration file where there is one), needs no Docker, runs in 10 s
or less, and reads "could not run" on a missing or stale build.

**Independent test**: add `.unique()` without regenerating, build, and the check fails. Generate,
and it passes. Remove the `UNIQUE` from the migration, and it fails again.

- [ ] T019 [US2] [UNPROBED] Prove the packaging and the build check (research E7):
  1. Add `@electric-sql/pglite` 0.4.6 to `templates/web-business/apps/api/package.json` `devDependencies`, and as a root devDependency in `package.json`.
  2. Relock, and check the release-age result.
  3. In a generated app, run a draft `codebase-check constraints apps/api`, ported from `specs/005-architecture-checks-verify/prototypes/rule11/checks-pkg`. It resolves `drizzle-orm`, `drizzle-kit/api` and PGlite with `createRequire` anchored at `apps/api/package.json`.
  4. Read the tables of a module with one entity.
  5. Build twice without a source change and record that every file under `apps/api/dist` is rewritten (the stale-build rule relies on it); touch one source file and record that the draft reports a stale build.
  6. Run `pnpm gen:api` (it builds, then rewrites `apps/api/src/generated/schema.ts`, which is then newer than `dist`), then the draft: record that it does **not** report a stale build (the rule leaves `src/generated/**` out, finding H1).

  Expected: the tables are read, part A runs, and the build check behaves as written. If the packaging fails, switch to research R6's probed packaging (the check package also a devDependency of `apps/api`, with optional peers) and record the switch.
- [ ] T020 [P] [US2] Write failing unit tests in `packages/checks/tests/constraints.test.ts`, on recorded app and migration folders in `packages/checks/tests/fixtures/constraints/` (the matrix cases of `specs/005-architecture-checks-verify/prototypes/rule11`). Cover:
  - each kind of `data-model.md` "Declared invariant";
  - NOT VALID foreign key, NOT VALID NOT NULL, a partial unique index and a `CHECK (x IS NOT NULL)`, each failing;
  - a migration that does not apply;
  - part B drift;
  - the TTY guard;
  - the naming of each finding kind (FR-007, finding M5): a field finding names the entity, the field, the column and the table; a `table` or `primary-key` finding the entity and the table; a `migration` finding the migration file and the statement's line; a `drift` finding the statement and its table;
  - each could-not-run reason, including a missing `dist/app.js` and a **stale build**: the newest `.ts` file under `<api-folder>/src`, excluding `<api-folder>/src/generated/**`, is newer than the newest `.js` file under `<api-folder>/dist` (set with explicit modification times): exit 2 with the build message, never a pass;
  - not stale: only a file under `src/generated/` is newer than `dist`, as right after `pnpm gen:api`; the check runs (finding H1);
  - no absolute path in any message or error;
  - sorted output.

  Turned green by T021.
- [ ] T021 [US2] Implement `packages/checks/lib/constraints.mjs` and `packages/checks/lib/constraints/` (`build.mjs`, `declared.mjs`, `applied.mjs`, `compare.mjs`, `drift.mjs`, `locate.mjs`) as `contracts/constraints-check.md` defines them. If `@codebase/primitives` 0.3.0 (spec 006) is in the template, `declared.mjs` also reads `defineEntity`'s `unique: [[…]]` option, with a case in `packages/checks/tests/constraints.test.ts` (cross-spec note; otherwise 006 does it). Then:
  - add `constraints` to the programs in `packages/checks/bin/codebase-check.mjs`;
  - add its `.d.mts`.
- [ ] T022 [US2] Template. In `templates/web-business/codebase.checks.json`:
  - add the entry `constraints` (step 6, after `generated-current`, `needs: ["app-loads"]`, `rules: ["11"]`, findings format);
  - remove the `notBuilt` entry for rule 11.

  In the same change:
  - update `packages/cli/tests/shell-ci.e2e.test.ts` (18 ids; sequences `[0..18]`, `[0..13, 18]`, `[0, 18]`) and the tests that read the runner's last line (`CI passed: steps 0–18.`); the runner itself is not edited;
  - in `packages/cli/tests/template-versions.test.ts`, pin PGlite 0.4.6 and that its PostgreSQL major equals the compose image's major;
  - add a rule 11 section to the template README: build first (`pnpm typecheck`), regenerate after changing an entity, never weaken a migration by hand, limits;
  - edit in place, per `contracts/app-checks-v5.md`: `specs/003-app-shell-workspace/contracts/shell-layout.md` (CI steps 0–18, the `constraints` entry); `specs/005-architecture-checks-verify/contracts/check-list.md` (the version 5 table: 18 entries, `constraints` at step 6, the last line `CI passed: steps 0–18.`; rule 11 leaves `notBuilt`); `specs/005-architecture-checks-verify/contracts/evidence-report.md` (in "Rules table in template version 5", the rule 11 row is checked by `constraints`).

  Repack and relock.
- [ ] T023 [US2] Write `packages/cli/tests/seeded-rule11.e2e.test.ts` with the cases `r11-missing-migration`, `r11-edited-migration` and `r11-no-docker`, tagged `[rule 11]`, each run two ways as in T018. Each case builds the API after planting its seed (`node scripts/checks.mjs build-contracts typecheck-api constraints`, or the runner module with the `needs` chain) and asserts exit 1 for a finding, never 2. Add the one new CI run of 005b (one per check step, FR-017) as a case of 005's `packages/cli/tests/seeded-ci.e2e.test.ts`: `r11-missing-migration` fails CI at `constraints`. Record the check's time on the clean, built app (10 s or less, SC-003). Run the whole end-to-end suite in WSL.
- [ ] T024 [US2] On Windows, in an app generated there:
  - `pnpm install --frozen-lockfile` and `pnpm typecheck`, then run `pnpm exec codebase-check constraints apps/api` clean;
  - plant the `r11-edited-migration` seed and run it again (a migration edit needs no rebuild);
  - compare the output with WSL's (same findings, SC-003);
  - record both runs in `evidence.md`.
- [ ] T025 [US2] OWNER: apply constitution amendment P1 in the same change as the rule 11 check (governance: an amendment that changes a check lands with it). The rules table row 11 becomes "Migration and constraint check (`codebase verify`) + module tests", as a MINOR or PATCH amendment with a Sync Impact Report in `.specify/memory/constitution.md`. The agent may draft the text in `work-log.md`; it does not edit the constitution.

**Checkpoint**: rule 11 is checked on Linux and Windows. The report's rule 11 row is "passed" on a
clean app.

---

## Phase 5: Size checkpoint

It comes before US3, so it comes before any work that a cut removes (finding M3): cut 1 removes
part of US3, cut 2 removes part of US5.

- [ ] T026 Size checkpoint, after US1 and US2:
  - record the work done and what is left in `specs/005b-rule-checks-toolkit-verify/work-log.md`;
  - compare the projection with size M (10 days); the estimate is 8.45 to 8.7 days, with the top of the range (10.35) over M;
  - if it is over, take **cut 1** (spec, Size): `ds/no-color-function` and `ds/no-text-direction` stay written in the plugin but are left off in `configs`, and their 7 seeds are dropped; this defers that part of FR-004, so the owner edits FR-004 before US3 starts;
  - if it is still over, take **cut 2**: the wrapper script with its dry-run comparison (T046 keeps only the two sync excludes) and the recorded negative run (T047) are dropped; the six checks, seeded coverage and the fixture tests stay; no requirement changes;
  - record the decision; the US3 and US5 tasks follow it.

---

## Phase 6: User Story 3 - Design-system rule without known gaps (P2)

**Goal**: rule 8 catches the forms of FR-004 in every script extension, style object and style
sheet under web source. Silencing in a style sheet fails. Version 4 apps keep their rule 8 labels.

**Independent test**: each seed of the rule 8 list fails. The design-system sources, the template
and the 004b fixture pages pass.

- [ ] T027 [US3] [UNPROBED] Prove the four-package release, with the template's lint configuration for the 0.3.0 export (research E4, finding H3):
  1. Port the prototype `specs/005-architecture-checks-verify/prototypes/rule8/eslint-config-ds` unchanged into `packages/design-system/eslint-config/` (its `package.json` already holds `@eslint/css` 2.0.1, the peer `eslint ^10.0.0` and `"files"` with `lib`). If T026 took cut 1, then switch `no-color-function` and `no-text-direction` off in `configs`.
  2. Set all four design-system packages to 0.3.0, and the patterns peer to `^0.3.0`.
  3. Rewrite `templates/web-business/eslint.config.js` for the 0.3.0 object export (`contracts/app-checks-v5.md`, "Lint configuration"): the base mapping on eight extensions; `...ds.scoped('apps/web/src', …)` with the generated and test-file ignores, in place of `ds.map(...)`, which throws on the object; the `i18n.ts` exception through `arch.exception` (`i18n.ts` sets `document.documentElement.dir`; not needed if cut 1 was taken); the header comment.
  4. Run `pnpm install`, `pnpm ds:release`, the four tgz paths in the template, `template.json` `"designSystem": "0.3.0"`, and `template-lock`.
  5. Generate an app in WSL and run `pnpm lint`: clean. Then plant one seed (`ml-2` in a `.tsx` page): it fails as rule 8. (`ml-2` in a `.jsx` file still passes here: the unchanged prototype's configs cover `.ts` and `.tsx` only; T029's review fixes add the six other extensions.)
  6. Run `pnpm test` in the toolkit. Expected: only the tests that still read the 0.2.0 export fail: `packages/design-system/eslint-config/tests/rules.test.ts` (rewritten in T028, green in T029), and `packages/checks/tests/eslint/plugin.test.ts` and `packages/web-primitives/tests/unit/lint.test.ts` (moved in T029). Any other failure is recorded and stops the work.

  Record the results and the three new registry packages.
- [ ] T028 [P] [US3] Rewrite `packages/design-system/eslint-config/tests/rules.test.ts` on `ruleId` from the 107-case matrix saved in `specs/005b-rule-checks-toolkit-verify/prototypes/rule8/cases.mjs` (sha256 in its README; its runner `run-cases.mjs` is for reference only, its imports do not resolve there). Add:
  - the review-fix cases: the six other script extensions, React's unit-less list (`WebkitLineClamp`, `strokeWidth`), `justify-content: left`, a style-map member and a conditional;
  - the owner answers: `dir="auto"` passes; named colors pass;
  - `tokens.css` with and without `tokenFiles` (0 and 13 findings);
  - "calling `.map` on the default export throws";
  - "the starter components and patterns pass";
  - if T026 took cut 1: the cases of `no-color-function` and `no-text-direction` still run against the plugin's rules (they stay written), and one test pins that `configs` leaves them off.

  Turned green by T029.
- [ ] T029 [US3] Finish the plugin in `packages/design-system/eslint-config/` (`index.js`, `index.d.ts`, `lib/scan.js`, `lib/script.js`, `lib/style.js`):
  - apply the review fixes of research E4 (among them the six other script extensions in `configs.scripts`); if T026 took cut 1, `no-color-function` and `no-text-direction` stay off in `configs`;
  - `package.json`: keep the dependency, peer and `"files"` that the port brought, and replace the prototype's description;
  - update `packages/web-primitives/tests/unit/lint.test.ts` (spread `ds.configs`; the hand-written direction test becomes `ds/no-text-direction`);
  - in `packages/checks/tests/eslint/plugin.test.ts`, move every use of the 0.2.0 list to the 0.3.0 object export, keeping what each test asserts (research E4, finding M1): the `ds.map(...)` call that builds the app config of the same-line test (FR-006: a rule 5 and a rule 8 finding on one line) and its `no-restricted-syntax` message-prefix split, which becomes the `ds/…` rule id; the test "the design-system rule keeps all its entries after the plugin list is spread", which reads `ds[0]` and becomes "every `ds/…` rule stays on after the plugin list is spread"; the expected `no-restricted-syntax@2` of the two inline-configuration cases, which becomes `ds/no-hex-color@2`;
  - edit in place `specs/003-app-shell-workspace/contracts/design-system-packages.md` (five rules, object export, `@eslint/css`).
- [ ] T030 [US3] Template, rule 8 (`templates/web-business/eslint.config.js` was already rewritten in T027):
  - `codebase.checks.json`: `ruleInfo.8.note` with the written limits;
  - `packages/cli/src/findings.ts`: **keep** the design-system message-prefix branch of the eslint adapter, which version 4 apps (design-system lint 0.2.0) still need (FR-016). In `packages/cli/tests/verify-findings.test.ts`, add a test that a recorded version 4 lint output (a `no-restricted-syntax` message starting `ds/…: `) is labelled 8 under a version 4 list, and one that a 0.3.0 output (`ruleId` `ds/…`) is labelled 8 under the version 5 list;
  - README rule 8 section with the false positives and the limits;
  - edit in place `specs/005-architecture-checks-verify/contracts/evidence-report.md`: in "Rules table in template version 5", the rule 8 note becomes the written limits (in place of "known gaps … closed by spec 005b").

  Release, repack and relock. The clean generated app passes.
- [ ] T031 [US3] Silencing in style sheets (research E5):
  1. Write failing tests in `packages/checks/tests/eslint/no-silencing-css.test.ts`: an `eslint-disable` and an `eslint-enable` comment in `.css` each fail, and a plain comment passes.
  2. Add the style-sheet branch to `arch/no-silencing` in `packages/checks/eslint/index.js`, and a `css/css` block for `apps/web/src/**/*.css` to `configs.recommended`.
  3. Declare `@eslint/css` 2.0.1 as a peer in `packages/checks/package.json`.
  4. In `packages/checks/tests/eslint/plugin.test.ts`, the pins this block breaks (finding M1): the allowed keys of a config object gain `language` and `languageOptions`, the allowed plugins gain `css`, and the table of which rule is on for which file gains a `.css` row under `apps/web/src` (`no-silencing`).

  [UNPROBED] Prove in a generated app that the peer resolves through the two vendored tarballs, and that the comment is found (fallback: scan of the source text). Record the result.
- [ ] T032 [US3] Write `packages/cli/tests/seeded-rule8.e2e.test.ts`:
  - the 31 seeds of research R4 (`specs/005-architecture-checks-verify/prototypes/rule8/seed-run.mjs`), planted in a page file, a slot file and a style sheet, each tagged `[rule 8]` (24 if T026 took cut 1: the 7 seeds of the extra forms are dropped);
  - the three regression checks;
  - the case `s-css-disable` (`contracts/seeded-violations.md`), tagged `[rule 8]`: it asserts the rule 8 finding at the color and the `silencing` finding at the comment.

  Replace the three seeds of `packages/cli/tests/shell-lint.e2e.test.ts` with a pointer to this file, or keep them tagged. Run the whole end-to-end suite in WSL.
- [ ] T033 [US3] Check SC-004: lint the design-system sources, the template and the 004b fixture pages with the new rules. The result must be 0 findings, apart from `tokens.css` (`tokenFiles`) and `i18n.ts` (exception; none is needed if T026 took cut 1). Record it in `evidence.md`.

**Checkpoint**: rule 8 has no known gaps beyond the written limits. Style-sheet silencing fails.
Version 4 apps still get their rule 8 labels.

---

## Phase 7: User Story 4 - Primitives stay in their home locations (P2)

**Goal**: a primitive used outside its home fails, naming the primitive, the file and the home.

**Independent test**: `defineOperation` in a page file and `defineEntity` in an operation file
each fail.

- [ ] T034 [P] [US4] Write the 132-case location table as tests in `packages/checks/tests/eslint/primitive-location.test.ts`, from `specs/005-architecture-checks-verify/prototypes/lint-plugin/probes/locations-12.mjs`. Add:
  - a renamed import, which fails;
  - a look-alike function from another file, which passes;
  - the generated and test folders, which are exempt.

  Turned green by T035.
- [ ] T035 [US4] Implement `arch/primitive-location` in `packages/checks/eslint/rules/primitive-location.js`, with `docs.codebaseRule: 'locations'` and the home table of `data-model.md`. Add its block to `configs.recommended` in `packages/checks/eslint/index.js`. In `packages/checks/tests/eslint/plugin.test.ts`, the pins this rule breaks (finding M1): `LABELS` gains `'primitive-location': 'locations'` (seven rules; `IDS` follows), and the table of which rule is on for which file gains `primitive-location` on the script files under `apps/api/src` and `apps/web/src` (not on generated or test folders).
- [ ] T036 [US4] Template:
  - add `"locations"` to the lint entry's `rules` in `templates/web-business/codebase.checks.json`;
  - remove the `notBuilt` entry for `locations`;
  - add the home-location table to the README;
  - edit in place `specs/005-architecture-checks-verify/contracts/evidence-report.md` (in "Rules table in template version 5", `locations` is a checked row after rule 12, no longer a not-built entry) and `specs/005-architecture-checks-verify/contracts/check-list.md` (the lint entry gains `locations`; it leaves `notBuilt`).

  Repack and relock. Check that the clean generated app, and 004's notes fixture module in an app, pass.
- [ ] T037 [US4] Write `packages/cli/tests/seeded-locations.e2e.test.ts` with `loc-server` and `loc-web`, tagged `[locations]`, each run two ways. Run the whole end-to-end suite in WSL.

**Checkpoint**: an app's report shows 10 rule rows checked (1, 3 type level, 4 static guard, 5 to 11)
plus `locations`, and 4 not built yet: 2, 3 graph half, 4 isolation test (006), 12 (SC-002).

---

## Phase 8: User Story 5 - Verify the toolkit itself (P2)

**Goal**: `codebase verify` runs in the toolkit with its own list, and writes an app-format report.
The rows of app-only rules are proven by tagged seeded tests.

**Independent test**: `bash scripts/verify-wsl.sh` exits 0 with the six checks listed. A scratch
copy with three seeds exits 5, naming them. (If T026 took cut 2: the same steps by hand, and no
scratch-copy run; the fixture tests of T045 prove the failing cases.)

- [ ] T038 [P] [US5] Write failing unit tests in `packages/cli/tests/verify-toolkit-list.test.ts` (`data-model.md`):
  - `kind: "toolkit"` is accepted;
  - a toolkit list with `templateVersion` is refused;
  - an app list without it is refused;
  - a version 4 app list (17 entries, `templateVersion` "4") is still accepted and runs (FR-016);
  - the template version is read from `templates/web-business/template.json`;
  - an unknown kind is refused;
  - `coverage` is refused outside a vitest entry, and any value other than `true` is refused;
  - `target.name` comes from the root `package.json`.

  Turned green by T039.
- [ ] T039 [US5] Implement the toolkit kind in `packages/cli/src/check-list.ts` and `packages/cli/src/verify.ts` (research E8).
- [ ] T040 [P] [US5] Write failing unit tests in `packages/cli/tests/verify-coverage.test.ts`, on recorded vitest JSON:
  - tags read from titles in the fixed format (`[rule N]`, `[<label>]` for a label the entry names); other bracketed text ignored;
  - a label row is passed, failed or could not run exactly as `data-model.md` ("The row rule") defines, including: an untagged failing test fails the entry but not the rows; the entry passed and no tagged test ran → failed; the entry failed and no tagged test ran → could not run;
  - a `suite-failed` finding (a test file that failed to load, so its titles and tags cannot be read): every label row of the entry reads could not run, except a label with a failing tagged test elsewhere, which reads failed (finding H2);
  - worse-of-two for labels that a direct check also names, including: a green direct check and a `suite-failed` finding in the entry → could not run; a failing direct check and a `suite-failed` finding → failed;
  - the row note lists the tagged titles;
  - deterministic order.

  Turned green by T041.
- [ ] T041 [US5] Implement seeded coverage in the vitest adapter of `packages/cli/src/findings.ts` and in `ruleRows` of `packages/cli/src/report.ts` (research E11), with the tag format as a constant, under the one row rule of `data-model.md` that T009 implements (no second rule for coverage rows).
- [ ] T042 [P] [US5] Add `--rules <file>` to `packages/checks/lib/security.mjs` (research E9), with tests in `packages/checks/tests/security.test.ts`. Add a unit test that pins the path `templates/web-business/config/semgrep-rules.yml` and its sha256 `5baf58a67eeb903ba88107b3b19da87b4fb97f6868824058d17b2ae13d4ace63` as the toolkit list's rules file.
- [ ] T043 [US5] Toolkit root files (`contracts/toolkit-verify.md`):
  - `codebase.checks.json` (the `e2e` entry with `"report": { "coverage": true }`; `notBuilt` with rule 4 part "isolation test" (006) and `ruleInfo.4` part "static guard", as in an app's list), `eslint.config.js` (with its `arch/no-silencing` block), `.jscpd.json` and `.semgrepignore`; if `reference/` exists (spec 006's app), the three ignore lists leave out `reference/**` (`contracts/toolkit-verify.md`, "Reference apps");
  - `.gitignore` gains `.codebase/`;
  - `package.json` gains jscpd 5.4.3; then `pnpm install`.

  Run `node packages/cli/src/main.ts verify` on Windows. Expected: typecheck, ds-lint, duplication and unit-tests pass; security and e2e could not run. Fix any finding in toolkit code without weakening a check, and record the run.
- [ ] T044 [US5] Tags:
  - add `[rule N]` tags to the seeded test titles of 005 (`packages/cli/tests/seeded-rule3.e2e.test.ts`, `seeded-boundaries.e2e.test.ts`, `seeded-lint.e2e.test.ts`, `seeded-scans.e2e.test.ts`), one tag per case, except a case whose only finding is `silencing` (no tag);
  - write `packages/cli/tests/toolkit-tags.test.ts`: it reads the toolkit list and the seeded test files, and fails if a label in the e2e entry's `rules` has no tagged test.
- [ ] T045 [US5] Runner unit tests on a fixture folder (FR-014), in `packages/cli/tests/verify-toolkit-run.test.ts` with `packages/cli/tests/fixtures/toolkit-mini/` (a toolkit-kind list with stub commands):
  - a passing run;
  - a failing unit test;
  - a clone;
  - a high-severity finding (stub scanner);
  - a claimed rule with no tagged test.

  Each case checks the exit status and the report.
- [ ] T046 [US5] Write `scripts/verify-wsl.sh`, and add the excludes `/.codebase/` and `/.impeccable/` to `scripts/sync-wsl.sh` (research E10). [UNPROBED] In WSL, run the wrapper:
  - prove the copy is unchanged during a full run (`unchangedDuringRun` true);
  - prove the dry-run comparison: it reports a file touched in the Windows tree during the run.

  Record both results, and the run time of the full toolkit list. If T026 took cut 2, only the two excludes are added; the wrapper is not written, and T054 runs its steps by hand (quickstart section 5).
- [ ] T047 [US5] Recorded negative run: in a scratch copy of the toolkit in WSL (never the repository), plant the three toolkit seeds of `contracts/seeded-violations.md` and run verify. Expected: exit 5, with findings for the test, the clone and the high-severity pattern. Record the result in `evidence.md`, then delete the scratch copy. If T026 took cut 2, this task is dropped (recorded as such): T045's fixture tests prove the same cases.

**Checkpoint**: toolkit verify works, and its report holds every item of the bootstrap evidence
report (SC-005).

---

## Phase 9: Polish and cross-cutting concerns

- [ ] T048 Run the whole end-to-end suite in WSL on the final template version 5 (SC-007): every suite of 003, 004, 004b, 005 and 005b.
- [ ] T049 Ctrl-C and signals on Windows (owner answer OQ2 a, FR-020):
  1. Add a Windows-only test in `packages/cli/tests/app-runner.test.ts`: start the runner in a new console group on a small list, send CTRL_BREAK while an entry runs, and assert `CI interrupted at <id>.`, exit 130, that the `always` entries still ran, and that a command stopped by the signal is "could not run".
  2. If the test shows the runner needs a Windows branch, add it in `templates/web-business/scripts/checks.mjs` (and repack and relock), with the test green on Windows and Linux.
  3. **Fallback (owner)**: if Windows cannot be driven this way from a test, record it as a known limit, with the evidence (each command tried and what it did), in `evidence.md`, in the template README and in `contracts/app-checks-v5.md` (and 005's `check-list.md` in place). The task is then done without the test.
- [ ] T050 Contracts of 003 and 005 (owner answer Q1 a): check that every in-place edit made with the code is complete and current, and finish any that is not (the list in the plan, "Owner answers"):
  - `specs/003-app-shell-workspace/contracts/shell-layout.md` (CI steps 0–18, the `constraints` entry; T022);
  - `specs/003-app-shell-workspace/contracts/design-system-packages.md` (five rules, object export, `@eslint/css`; T029);
  - `specs/005-architecture-checks-verify/contracts/check-list.md` (the exception mechanism in "Lint configuration", T011; the lint entry's rule 4, the rule 4 part split in `notBuilt` and `ruleInfo.4`, T017; the version 5 table and rule 11 out of `notBuilt`, T022; `locations`, T036; the Windows limit if recorded, T049);
  - `specs/005-architecture-checks-verify/contracts/evidence-report.md` (the row rule, T009; `rules[]` and the rule 4 rows, static guard and isolation test, T017; the rule 11 row, T022; the rule 8 note, T030; the `locations` row, T036).
- [ ] T051 Final release:
  - `node scripts/primitives-release.ts`, `pnpm ds:release` and `node scripts/template-lock.ts` twice; the bytes must be identical;
  - the pin test in `packages/cli/tests/template-versions.test.ts` passes: the released list has 18 entries; `notBuilt` is exactly rule 2 (011), rule 3 part "graph half" (011), rule 4 part "isolation test" (006) and rule 12 (010), and `ruleInfo.4.part` is "static guard" (if spec 006 landed first: exactly rule 2, rule 3 graph half and rule 12, no `ruleInfo.4.part`, and 006's `isolation` entry; research E16); there is no entry of spec `005b`;
  - record the sha256 of each vendored file.
- [ ] T052 Bootstrap evidence for 005b's own work, in `evidence.md`:
  - Windows: `pnpm typecheck`, `pnpm test`;
  - WSL: typecheck, unit tests, the whole end-to-end suite, toolkit Semgrep (0 high) and toolkit jscpd (0 hand-written clones);
  - the hash comparison between Windows and Linux.
- [ ] T053 Fresh-app verify report (SC-002, FR-018): generate an app in WSL and run verify. Expected:
  - exit 0;
  - 10 rule rows checked (1, 3 type level, 4 static guard, 5 to 11) plus `locations`, and 4 not built yet: 2, 3 graph half, 4 isolation test (006), 12 (if spec 006 landed first: rule 4 one checked row, and 3 not built yet; research E16);
  - the time is inside 005's 5 minutes.

  Paste the Markdown summary into `evidence.md`.
- [ ] T054 Toolkit verify report (SC-005, FR-013, FR-018): run `bash scripts/verify-wsl.sh` on the final tree (by hand with the same steps if T026 took cut 2). Expected: exit 0; rows 2, 3 graph half, 4 isolation test and 12 not built yet. Paste the Markdown summary into `evidence.md`.
- [ ] T055 Independent review: a fresh agent reviews 005b's code changes against the spec and contracts. Fix every accepted finding with a test, and record the rejected ones with reasons in `work-log.md`.
- [ ] T056 Close out `specs/005b-rule-checks-toolkit-verify/work-log.md`:
  - follow-ups for later specs, including research E14's two items (owner answer 5a) and anything found in T055;
  - the release-age facts for the new packages;
  - the resume note.

  Clean up the WSL folders and the `<app>-ci` projects this spec created (leave every other container alone).
- [ ] T057 OWNER: run the hosted CI workflow of a generated template version 5 app once. It proves the `constraints` step (PGlite) and the Semgrep step on a hosted runner.
- [ ] T058 OWNER: log the hours for 005b in `work-log.md` and compare them with size M (SC-006).
- [ ] T059 OWNER: after T001 to T058 are done, mark 005b Done in `specs/001-v1-roadmap/spec.md`. Then apply constitution amendment P2 (PATCH): remove the bootstrap evidence clause from Principle V and from Governance in `.specify/memory/constitution.md`.

---

## Dependencies and execution order

- **T001** blocks every task from T003 on. **T002** is done.
- **Phase 2** (T004–T012) blocks every user story.
- **US1** (Phase 3) and **US2** (Phase 4) are independent of each other. Both change the template
  list and the check package, so they are done one after the other (US1 first), not in parallel.
- **T026** (size checkpoint, Phase 5) comes after US1 and US2 and before US3, so no work that a cut
  removes is built before it. US3 and US5 follow its decision.
- **US3** (Phase 6) depends on T026 and on T011 (`arch.exception` for the `i18n.ts` exception,
  written in T027). Its style-sheet silencing (T031) depends on T029 (`@eslint/css` in the
  design-system lint).
- **US4** (Phase 7) depends on Phase 2 only; it is done after US3 in this order.
- **US5** (Phase 8) depends on:
  - T007 and T009 (checked-label rows, never-checked rows);
  - the seeded files of US1 to US4 (the tags; T044);
  - US3 (the toolkit's `eslint.config.js` imports design-system 0.3.0).
- **T025** (OWNER, P1) lands with T022/T023. **T059** (OWNER, P2) comes last.
- **Phase 9** comes after all stories. T049 is independent of the stories and may run any time
  after Phase 2.

### Parallel opportunities

- T006, T008 and T010 (different test files).
- T014 with T013's write-up.
- T020 after T019.
- T028 after T027.
- T034 any time after Phase 2.
- T038, T040 and T042 (different files).

End-to-end runs are not parallel: one CI or verify run per machine at a time (005, port 3100).

## Implementation strategy

- **MVP**: Phases 1 and 2, then US1 (rule 4). That is the highest-risk rule for tenant isolation,
  and the first gate-G1 item.
- **Then**, in order: US2 (rule 11), the size checkpoint, US3 (rule 8), US4 (locations), US5
  (toolkit verify, which needs the tags of all the seeded tests).
- **Each story** ends with the whole end-to-end suite green, so the template stays releasable after
  every story.

## Counts

| Phase | Tasks | Of which OWNER |
| --- | --- | --- |
| Phase 1, Setup | 3 | 2 (T001; T002, done) |
| Phase 2, Foundational | 9 | 0 |
| Phase 3, US1 | 6 | 0 |
| Phase 4, US2 | 7 | 1 (T025) |
| Phase 5, Size checkpoint | 1 | 0 |
| Phase 6, US3 | 7 | 0 |
| Phase 7, US4 | 4 | 0 |
| Phase 8, US5 | 10 | 0 |
| Phase 9, Polish | 12 | 3 (T057, T058, T059) |
| **Total** | **59** | **6** |
