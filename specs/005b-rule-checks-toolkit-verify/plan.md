# Implementation Plan: Remaining Rule Checks and Verify on the Toolkit

**Branch**: `005b-rule-checks-toolkit-verify` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005b-rule-checks-toolkit-verify/spec.md`

**Status**: Planned. Implementation waits until spec 005 is Done (roadmap FR-007; owner answer 6a
of 2026-12-10, no exception). 005's agent tasks are finished. Its owner tasks are still open: T056
(hosted CI run) and T057 (hours).

**Markers used in this plan**:
- **[E n]** refers to a plan decision in [research.md](research.md), section 3.
- **[UNPROBED]** marks a design point that no one has run yet. A task must prove it first.
- **Q1**, **OQ1** and **OQ2** were answered by the owner on 2026-12-10, option a each (research
  section 4). So was the second analysis (answer 9a: apply every fix; rule 4 in two parts, E16).

The reference is constitution v1.3.1.

## Summary

005b closes the four gaps that 005 left in `codebase verify`.

- **Rule 4.** A new typed lint rule, `arch/tenant-access`. It fails when module code reaches a
  tenant-scoped table through the raw transaction instead of the organization-scoped access. It is
  rule 4's static guard. The isolation test that the constitution names as rule 4's enforcer is
  spec 006's, so the report lists it as rule 4, part "isolation test", not built yet [E16].
- **Rule 11.** A new check program, `codebase-check constraints apps/api`. It applies the app's
  migrations to an in-process PostgreSQL 17 (PGlite) and compares the database catalog with what
  each entity declares. It also fails when `db:generate` would write a migration.
- **Rule 8.** The design-system lint becomes a five-rule plugin (design system 0.3.0). It covers
  style objects, style sheets and every script extension.
- **Home locations.** A lint rule, `arch/primitive-location`, keeps each of the 12 primitives in its
  home file.
- **Silencing.** Inline disable comments in style sheets now fail, and so does an exception block
  written by hand in the lint configuration, without the helper that requires a reason (FR-003,
  [E3]).
- **Verify on the toolkit.** `codebase verify` also runs in the toolkit repository, with its own
  six-check list. The run that counts as evidence is the one in the WSL copy. The rows of the rules
  that only an app can break are proven by tagged seeded tests.

**New releases:**

| Release unit | Version |
| --- | --- |
| `@codebase/checks` | 0.2.0 |
| Design system (four packages) | 0.3.0 |
| Template | version 5 (18 check-list entries) |

**Owner answers built in** (2026-12-10):
- A rule row that was never actually checked reads "could not run" (OQ1, E15).
- The app runner's Ctrl-C and signal handling gets a Windows test, or a recorded limit with the
  evidence if Windows cannot be driven that way (OQ2).
- The contracts of 003 and 005 are edited in place for template version 5 (Q1), each edit in a
  named task (list under "Owner answers").
- Every fix of the second analysis is applied, and rule 4 is split into "static guard" (005b) and
  "isolation test" (not built yet, spec 006), like rule 3 (answer 9a, E16). The report lists 4
  entries as not built yet.

**Evidence.** Every new check gets permanent seeded violations, and both reports are recorded: a
fresh app's and the toolkit's. When 005b is Done, the bootstrap evidence clause can be removed (an
owner amendment).

## Technical Context

**Language/Version**:
- TypeScript, `strict: true`. The CLI stays standard library only and runs through Node 24 type
  stripping.
- The check package and the design-system lint are plain ES modules with hand-written type
  declarations, as in 005.

**Primary Dependencies** (exact pins). Every new package listed here was released long enough ago
for the current release-age setting, so none needs an exclusion. That setting is still the owner's
open question from 003.
- **New:**
  - `@electric-sql/pglite` 0.4.6 (PostgreSQL 17.5), a devDependency of the template's `apps/api`
    and of the toolkit root.
  - `@eslint/css` 2.0.1, a dependency of `@codebase/eslint-config-ds` 0.3.0. It brings
    `@eslint/css-tree` 4.1.5 and `mdn-data` 2.38.1.
  - jscpd 5.4.3 at the toolkit root.
- **Reused:**
  - ESLint 10.16.0 and typescript-eslint 8.75.0
  - drizzle-orm 0.45.4 and drizzle-kit 0.31.11
  - TypeScript 6.0.3
  - Semgrep 1.180.0, with the frozen rules file of template version 4
- **Unchanged:** `@codebase/primitives` 0.2.0 and `@codebase/web-primitives` 0.1.0. Spec 004's
  packages are not changed.

**Storage**:
- No storage of its own.
- Rule 11 uses a throwaway in-process database for each run.
- Reports go to `.codebase/`.

**Testing**:
- **Vitest unit tests** for:
  - the new lint rules: the rule 4 matrix of 56 cases, the location table of 132 cases,
    style-sheet silencing, and exception blocks written by hand;
  - the design-system plugin: 107 cases;
  - the constraints program, on recorded migration folders run on PGlite;
  - toolkit list validation;
  - seeded coverage in the vitest adapter;
  - checked-label rows in the report.
- **End-to-end suite in WSL** for:
  - the seeded violations on a freshly generated app;
  - one CI run for the new step;
  - the template version 5 pins;
  - verify on a fresh app.
- **One recorded toolkit verify run**, with a second run on a scratch copy that holds the three
  seeds.

**Target Platform**:
- Linux: WSL on the owner's machine, and hosted runners.
- Rule 11 also runs on Windows (SC-003).
- Toolkit verify counts only in the WSL copy [E10].

**Project Type**: lint rules and check programs in two vendored packages, a CLI change, a toolkit
configuration and a template release.

**Performance Goals**:
- Rule 11 runs in 10 s or less on a new app. Research measured 2.2 to 6 s.
- App verify stays inside 005's 5 minutes. Typed lint adds about 4 to 9 s, as measured in research.
- Toolkit verify has no target. Research estimates 9 to 14 minutes. The recorded run measures it.

**Constraints**:
- The app never references the toolkit.
- A check command exits non-zero exactly when its check fails.
- No absolute path or timestamp appears outside the report's run section.
- Spec 002's benchmark kit is neither used nor changed.
- Spec 004's packages are not changed.
- No inline escape for any rule (005 FR-017).

**Scale/Scope**:
- 2 new lint rules (`arch/tenant-access`, `arch/primitive-location`) and 2 new branches of
  `arch/no-silencing` (style sheets; exception blocks written by hand in the lint configuration).
- 5 design-system rules.
- 1 new check program.
- 1 new list entry, for 18 in all. `notBuilt` keeps 4 entries (2, 3 graph half, 4 isolation test,
  12).
- 1 toolkit list of 6 checks.
- 46 new seeded cases: 40 that must fail and 6 that must pass.
- Estimate: 8.45 to 8.7 engineer-days, range 7.4 to 10.35. See Size.

## Constitution Check

*GATE: must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies how | Status |
| --- | --- | --- |
| I. Executable Rules | Rule 4's static guard, rule 8 (gaps), rule 11 and the home locations become failing checks, each with permanent seeded violations. Silencing in style sheets fails. Exceptions are configuration with a required reason, never inline; a block written by hand fails [E3]. | Pass |
| II. Compose Modules | The location check enforces "each primitive MUST live in its designated location". | Pass |
| III. Module Contracts | No change. Rule 1 and rule 7 stay as in 005. | Pass |
| IV. Secure and Tenant-Isolated | The rule 4 static guard comes before 006's isolation test, which the rules table names as rule 4's enforcer; the report shows rule 4 in two parts and the isolation test as not built yet [E16]. Rule 11 makes declared invariants into constraints that are checked. No high-severity Semgrep finding in the toolkit's own code is checked by the toolkit list. | Pass |
| V. Verified Before Done | `codebase verify` now runs on the toolkit too. This is the condition that ends the bootstrap clause. Every check a later spec adds is listed as not built yet and never counts as passed: rule 2, rule 3's graph half, rule 4's isolation test (spec 006) and rule 12, in app and toolkit reports (second analysis C1). 005b's own work still carries bootstrap evidence plus both verify reports (FR-018). | Pass |
| VI. Toolkit, Not Runtime | The app's CI uses only vendored files and app dependencies. Toolkit verify is the same command with a second list kind. The report stays deterministic outside its run section. | Pass |
| VII. Measured | Same duplication threshold and the same frozen Semgrep rules for the toolkit and for apps. The benchmark kit is untouched. | Pass |
| VIII. Prove Reuse First | No extension list for PGlite, no fingerprint scope field and no exception list in the check list [E3, E7, E10]. No configuration for fixed values: rule 4's schema-file and module-folder patterns are constants [E2], and seeded coverage is switched on by `coverage: true` with the tag format fixed in verify [E11] (first analysis, finding C1). The toolkit reuses the app's check programs. | Pass |
| UI constraints (starter set) | The design-system lint grows from 43 to about 370 lines and gains one dependency (0.3.0). The constitution says the starter set "is replaced, not grown, when the design-system project ships". That project has not shipped, and the owner chose this home (answer 4a, 2026-12-09). | Pass, with a note (Complexity Tracking) |
| Stack table: "PostgreSQL, same engine in dev, test, and prod" | PGlite is a check engine, not a test database. Module tests stay on Testcontainers, and the end-to-end step stays on the real image. The same major version (17) is pinned by a test. | Pass, with a note (Complexity Tracking) |
| Rules table: rule 11 "Migration checklist" | The check replaces the checklist. Governance requires the amendment to land with the check, so the amendment (proposal P1) is an owner task timed with the rule 11 release. | Pass, if the owner applies P1 |

**Post-design re-check**: pass against constitution v1.3.1. Two owner amendments are pending: P1
(rules table, rule 11) lands with the check, and P2 (removing the bootstrap clause) comes after
005b is Done.

## Project Structure

### Documentation (this feature)

```text
specs/005b-rule-checks-toolkit-verify/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md  tasks.md  work-log.md
├── contracts/ (app-checks-v5.md, lint-rules.md, constraints-check.md, toolkit-verify.md,
│               seeded-violations.md)
├── evidence.md                       # created during implementation
└── checklists/requirements.md
```

### Source code (repository root)

These are changes to what 005 built. Nothing below is built yet.

```text
packages/checks/                          # @codebase/checks 0.1.0 → 0.2.0
├── eslint/index.js                       # + arch/tenant-access (rule 4), arch/primitive-location,
│                                         #   style-sheet and hand-written-exception branches of
│                                         #   arch/no-silencing, exception()
├── eslint/rules/tenant-access.js         # ported from prototypes/rule4 (typed)
├── eslint/rules/primitive-location.js    # ported from prototypes/lint-plugin
├── lib/constraints/                      # build.mjs (missing or stale build; src/generated/** left
│                                         #   out [E7]), declared.mjs, applied.mjs,
│                                         #   compare.mjs, drift.mjs (part B), locate.mjs
├── lib/constraints.mjs                   # the program entry
├── lib/security.mjs                      # + --rules <file>
├── bin/codebase-check.mjs                # + constraints
└── tests/                                # + tenant-access, primitive-location, css silencing,
                                          #   constraints (PGlite fixtures), exception helper
packages/design-system/                   # four packages 0.2.0 → 0.3.0
└── eslint-config/                        # index.js, index.d.ts, lib/scan.js, lib/script.js,
                                          #   lib/style.js, tests/rules.test.ts (107 cases)
packages/web-primitives/tests/unit/lint.test.ts   # spreads ds.configs; direction test → ds rule
packages/cli/src/
├── check-list.ts                         # + kind "toolkit", template version from template.json
├── findings.ts                           # + seeded coverage (tags); the ds message-prefix branch stays (v4 apps)
└── report.ts                             # + rows for checked labels; never-checked rows (OQ1);
                                          #   worse-of-two for toolkit rows
packages/cli/tests/app-runner.test.ts     # + Windows-only Ctrl-C and signal test (OQ2)
packages/cli/tests/                       # + verify-toolkit-list, verify-coverage, report rows;
                                          #   seeded-rule4/-rule8/-rule11/-locations e2e; tags on
                                          #   005's seeded titles; template-versions pins
codebase.checks.json  eslint.config.js  .jscpd.json  .semgrepignore   # toolkit root (new)
package.json  pnpm-lock.yaml  .gitignore                              # + jscpd, PGlite; .codebase/
scripts/verify-wsl.sh (new)  scripts/sync-wsl.sh (+ excludes)  scripts/primitives-release.ts (unchanged)
templates/web-business/                   # template version 5
├── codebase.checks.json                  # 18 entries; lint + 4 (static guard), locations; constraints;
│                                         #   notBuilt 2, 3 graph half, 4 isolation test (006), 12
├── eslint.config.js                      # ds.scoped, eight extensions, i18n.ts exception via arch.exception
├── apps/api/package.json                 # + @electric-sql/pglite 0.4.6
├── template.json                         # version 5, designSystem 0.3.0, checks 0.2.0
├── README.md  pnpm-lock.yaml             # scripts/checks.mjs unchanged (its last line is computed)
└── vendor/                               # checks 0.2.0 tgz; four design-system 0.3.0 tgz
```

**Structure decision.** No new package. 005's two vendored homes grow:
- rules 4, locations and silencing go into the check package;
- rule 8 goes into the design-system lint.

The toolkit runs the same check programs from the workspace source [E8].

## Size

| Work package | Days |
| --- | --- |
| Rule 4: typed rule, matrix tests, block, `no-unsafe-*`, README | 1.25 |
| Rule 8: design-system 0.3.0 plugin, fixes, tests, release, template block | 2.0 |
| Rule 11: constraints program, PGlite tests, wiring, packaging proof | 1.2 |
| Home locations | 0.4 |
| Silencing in style sheets | 0.15 |
| Exception helper, and the check that fails an exception written by hand | 0.2 |
| Toolkit verify: list kind, root files, `--rules`, coverage tags, wrapper | 0.7 |
| Report rows and notes, rule 4 in two parts | 0.15 |
| OQ1: rows of rules never actually checked | 0.15 |
| OQ2: Windows Ctrl-C proof, or the recorded limit | 0.25 to 0.5 |
| Seeded end-to-end cases and the CI run of the new step | 0.75 |
| Template version 5 release, pins (including `plugin.test.ts`), README, contracts | 0.65 |
| Evidence, both verify reports, review fixes | 0.6 |
| **Total** | **8.45 to 8.7** |

The range is 7.4 to 10.35. The middle is inside size M (10); **the top of the range is over M**,
because the owner's answers to OQ1 and OQ2 add 0.4 to 0.65 day and the second analysis's fixes
about 0.2 day (research section 5). All figures are estimates; none is measured.

005 showed that analysis rounds add tests that are not in the table. The size checkpoint task
(T026) comes after US1 and US2 (rules 4 and 11) and before US3, so it comes before any work that a
cut removes (second analysis, finding M3).

If the projection goes over M, cut in this order (the same text as the spec's Size and research
section 5):
1. **Cut 1**: leave `ds/no-color-function` and `ds/no-text-direction` off in `configs` (still
   written in the plugin) and drop their 7 seeds. This defers that part of FR-004, so taking the
   cut needs the owner to edit FR-004 at the checkpoint. About 0.45 day.
2. **Cut 2**: the smallest toolkit verify. The six checks, seeded coverage (FR-012) and the runner's
   fixture tests (FR-014) stay; the wrapper script with its dry-run comparison (T046 keeps only the
   sync excludes) and the recorded negative run on a scratch copy (T047) are dropped, and the
   evidence run is done by hand with the wrapper's steps. No requirement changes. About 0.25 day.

With both cuts the top of the range is about 9.65 days, inside M.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| Planned and tasked while 005 is not Done (FR-007) | Owner request of 2026-12-10. Implementation still waits (T001). | Waiting would hold the documents for two owner-only tasks. |
| The starter design-system lint grows from 43 to about 370 lines and gains `@eslint/css` (0.3.0) | Owner answer 4a: rule 8 lives in the design-system lint. The constitution's "replaced, not grown" applies when the design-system project ships. | Moving the rules to `@codebase/checks` (4b) would split one rule across two packages, and it was not probed. |
| PGlite in the check, although the stack table asks for "the same engine in dev, test, and prod" | Rule 11 must run without Docker and on Windows (owner answer). The engine has the same major version as the app's database. | A database container makes the check need Docker and costs about 0.4 day more (research R6). |
| The check package sets five typescript-eslint rules (`no-unsafe-*`) | FR-002. 005's test that "the plugin sets no core rule" is widened to exactly these five. | A separate block in the template would leave apps from the package without them. |
| The design-system packages bump to 0.3.0 together, although only the lint changes | `ds-release.ts` and the template-versions test require one shared version (research R4). | Splitting the version scheme would change 003's release contract. |
| The toolkit's evidence run depends on one machine's WSL setup | Semgrep, Docker and the Playwright libraries exist only there (research R8). The wrapper encodes it. | A hosted runner needs a repository and a login (an owner task, out of scope). |

## Blockers and Risks

1. **005 not Done (FR-007).** Nothing is built until the owner closes 005's T056 and T057 and marks
   005 Done (T001). The owner chose to wait, with no exception (answer 6a).
2. **Design points nobody has run.** Each has a proving task before the work that depends on it:
   - the typed rule 4 inside the packed check package [E2];
   - the `@eslint/css` peer path through two tarballs, and the comment access [E5];
   - the rule 11 packaging (resolving from `apps/api`) [E7];
   - the four-package design-system release with the toolkit suites [E4];
   - the toolkit copy staying unchanged during a run, and the dry-run comparison [E10].
3. **Research trust.** Four of the five reports this plan uses were not independently reviewed. The
   first task of each rule check is its failing test.
4. **False positives with no inline escape.** Rule 4's `sqlName` and metadata cases, and rule 8's
   "Order #1234", `dir` props and lengths in styles, each need an exception or a rewrite. The README
   lists them.
5. **Type-shape dependence.** Rule 4 reads Drizzle's and the primitives' type shapes. The canary
   message turns an upgrade into a failing check, not a silent pass.
6. **Run time.** Typed lint and the end-to-end suite get slower. Toolkit verify takes an estimated
   9 to 14 minutes for every toolkit change in specs 006 to 013.
7. **Template version 5** changes what 003's open owner tasks (T041, T055) run against, if they are
   still open by then. 005's owner tasks are done before any 005b work starts (T001).
8. **Contracts of 003 and 005.** The design-system rule table, the CI step list, the report's
   location row, the rule 4 rows and the row rule change. The owner approved editing them in place
   (Q1 a); each edit has a named task (Owner answers).
9. **Size.** The top of the range (10.35 days) is over M. The size checkpoint after rules 4 and 11,
   before the work of either cut, decides whether to apply the cuts.
10. **Windows signals (OQ2).** Windows may not be drivable with CTRL_BREAK from a test. The task then
    records the limit with its evidence; it does not count as a failure of the spec.
11. **Rule 4's isolation test is spec 006's** [E16]. Until 006 builds it, rule 4 is reported in two
    parts and the isolation test reads "not built yet". 006 is expected to land first (005b waits for
    005 Done): then T017 starts from 006's list, which holds the `isolation` check and
    `{ "rule": "4", "part": "static guard", "spec": "005b" }`, and merges the two parts (E16).

## Owner answers (2026-12-10)

- **Q1 → a.** The implementation edits in place, in the change that alters what they describe. Each
  edit belongs to one named task, whose text names it (second analysis, finding M2); T050 checks
  that all of them are done and current:

  | Contract (edited in place) | Edit | Task |
  | --- | --- | --- |
  | 005 `evidence-report.md` | The row rule: never-checked rows and the `suite-failed` rule (OQ1, H2) | T009 |
  | 005 `check-list.md` | "Lint configuration": exceptions are written with `arch.exception(...)`; a block written by hand fails (M4) | T011 |
  | 005 `evidence-report.md` | `rules[]`: rules 3 and 4 have two rows each; a new "Rules table in template version 5", a copy of version 4's with the rule 4 rows changed: static guard from `lint`, with its note, and isolation test, not built yet, spec 006 | T017 |
  | 005 `check-list.md` | The lint entry gains rule 4; `notBuilt` rule 4 (005b) becomes rule 4 part "isolation test" (006); `ruleInfo.4` part "static guard" and its note | T017 |
  | 005 `check-list.md` | The version 5 table: 18 entries, `constraints` at step 6, last line `CI passed: steps 0–18.`; rule 11 leaves `notBuilt` | T022 |
  | 005 `evidence-report.md` | The rule 11 row: checked by `constraints` | T022 |
  | 003 `shell-layout.md` | CI steps 0–18 and the `constraints` entry | T022 |
  | 003 `design-system-packages.md` | Five rules, the object export, `@eslint/css` | T029 |
  | 005 `evidence-report.md` | The rule 8 note: the written limits replace "known gaps … closed by spec 005b" | T030 |
  | 005 `check-list.md` and `evidence-report.md` | `locations`: a label of the lint entry and a checked row after rule 12; it leaves `notBuilt` | T036 |
  | 005 `check-list.md` | The Windows Ctrl-C limit, only if the fallback is taken | T049 |

- **OQ1 → a.** A rule row that was never actually checked reads "could not run" (E15).
- **OQ2 → a.** A Windows test for Ctrl-C and signal handling, or the recorded limit with evidence.
- **5 → a.** 005's two extra follow-ups stay for later (E14).
- **6 → a.** Implementation waits until 005 is Done (T001).
- **9 → a** (second analysis). Every fix is applied. Rule 4 is split into "static guard" (005b) and
  "isolation test" (not built yet, spec 006), like rule 3 (E16); 4 entries are not built yet. This
  is not a constitution change: the rules table already names the integration test template as
  rule 4's enforcer, and Principle V requires a later spec's check to be listed as not built.
