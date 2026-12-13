# Implementation Plan: Architecture Checks and `codebase verify`

**Branch**: `005-architecture-checks-verify` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-architecture-checks-verify/spec.md`

**Status**: In progress. Roadmap FR-007 blocked implementation until 004 is Done (owner task T062)
or the owner records an exception; the owner recorded that exception on 2026-12-09, so
implementation has started.

Scope is the spec as trimmed by the split of 2026-12-09 (owner answers: all option a). Markers:
**[D n]** refers to a plan decision in `research.md` ("Plan decisions"), **[UNPROBED]** marks a
design point that research did not run and that a task must prove first, and **[AGE]** marks the
open 003 owner question about the package manager's release-age setting. The fixes of the three
analyses of 2026-12-09 are applied (owner answers: all option a); the reference is constitution
v1.3.1 (1.3.0 made the changes this plan relies on; 1.3.1 is a wording patch).

## Summary

Add `codebase verify` to the CLI and give every new app (template version 4) its own check list,
`codebase.checks.json`, with two readers: the app's own runner `scripts/checks.mjs`, which its CI
calls and which stops at the first failure, and `codebase verify`, which runs every entry, turns
each tool's output into findings and writes the evidence report (JSON and Markdown) into
`.codebase/`. A new vendored package, `@codebase/checks`, carries an ESLint plugin (`arch/*` rules
for rule 5, rule 6 page content and silencing) and a `codebase-check` command with small check
programs (import boundaries through dependency-cruiser, duplication through jscpd, the security
scan through Semgrep, the silencing search, and the app-load check for rule 3). Rules 1, 3 (type
level), 5, 6, 7, 9 and 10 become failing checks, rule 8 runs in its existing form, and rules 2, 3
(graph half), 4, 11, 12 and the location checks are listed as not built yet. Proof: one permanent
seeded-violation test per rule in scope on a freshly generated app.

## Technical Context

**Language/Version**: TypeScript, `strict: true`. The CLI stays standard library only, run by Node
24 type stripping (003 research R6). The app runner and the check programs are plain ES modules
(`.mjs`/`.js`), so the app needs no build to run its CI.

**Primary Dependencies** (exact pins; none needs a release-age exclusion today [AGE]):
- dependency-cruiser 18.9.0 (template root dev dependency; rules 1, 5 d, 6, 7).
- jscpd 5.4.3 (template root dev dependency; rule 9) [D4].
- Semgrep 1.180.0 (not an npm package; pinned in the check list; rule 10), with the frozen rule
  file copied to `config/semgrep-rules.yml` (1,701,087 bytes, sha256 `5baf58a67eeb903ba88107b3b19da87b4fb97f6868824058d17b2ae13d4ace63`).
- ESLint 10.16.0 and typescript-eslint 8.75.0 (already in the template).
- `@codebase/checks` 0.1.0 (new, vendored like the primitives packages; no registry dependency;
  peers: eslint, dependency-cruiser, jscpd).
- Unchanged: `@codebase/eslint-config-ds` 0.2.0 (rule 8 as it is; 0.3.0 is spec 005b).

**Storage**: none. Report files in the app's `.codebase/` (ignored by git and Docker).

**Testing**: Vitest unit tests for the CLI (list validation, runner with stub commands, each
adapter on recorded tool output, report determinism) and for the check package (plugin rule cases,
check programs on fixtures); the end-to-end suite in WSL (seeded violations, CI step order,
CI-equals-verify, a full verify run with Docker).

**Target Platform**: verify and the app's CI pass on Linux (WSL on the owner's machine, hosted
runners). On Windows the checks that need Semgrep or Docker report "could not run".

**Project Type**: CLI command, one new library package in the toolkit workspace, and a template
update.

**Performance Goals**: verify on a new app in 5 minutes or less (SC-006). Static checks were
measured at about 28 s together; the Docker part is estimated at 60 to 75 s [UNPROBED]. The time
is measured on the complete list in the final run (task T050).

**Constraints**: the app never references the toolkit (003 independence test); one command per
check, used by both readers; a check command exits non-zero exactly when it fails; no timestamps
or absolute paths outside the report's run section; no change to spec 002's benchmark kit, to
`@codebase/primitives` or to the design-system packages. Constitution v1.3.1 (amended on
2026-12-09 by the owner's decision) is the reference for the Constitution Check below.

**Scale/Scope**: 1 CLI command, 1 package (5 lint rules, 5 check programs), 17 check-list entries,
6 output adapters (tsc, eslint, vitest, playwright, the common findings file, exit), report schema
v1, 24 seeded cases, template version 4. Estimate: 7.55
engineer-days (range 6.5 to 9), inside size M (see Size).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies how | Status |
| --- | --- | --- |
| I. Executable Rules | Each rule in scope becomes a failing check with a permanent seeded-violation test. Silencing a check is itself a failure. | Pass |
| II. Compose Modules | Rule 5 (no hand-written requests, routes or API types) and rule 6 become checks. Home-location checks are 005b's. | Pass (scoped) |
| III. Module Contracts | Rule 1 (public entries) and rule 7 through dependency-cruiser, the tool the stack table names. Manifests are 008. | Pass (scoped) |
| IV. Secure by Default | Rule 3 at type level and at load; rule 10 with a pinned offline rule set. Rule 4 is 005b's. | Pass (scoped) |
| V. Verified Before Done | Delivers `codebase verify` and the evidence report. As the constitution requires (since v1.3.0), verify runs every rule that has a check and the report lists all twelve, the others as not built yet with their owning spec. `--affected` is spec 012's; a full run satisfies the agent rule until then. 005's own work carries bootstrap evidence (the clause ends with 005b). | Pass |
| VI. Toolkit, Not Runtime | The app's CI runs from app files and vendored packages only. The CLI stays non-interactive with `--json`; the report is deterministic outside its run section, which the constitution excludes from the determinism rule (since v1.3.0). The graph step starts with spec 011. | Pass |
| VII. Measured | Duplication threshold and security rule set are the benchmark's, copied, so results stay comparable. Benchmark kit untouched. | Pass |
| VIII. Prove Reuse First | No single-check flag, no list-integrity feature, no configuration beyond the check list. Split instead of growing past M. | Pass |
| UI constraints | Rule 8 lint unchanged in 005 and proven to stay active beside the new lint rules. | Pass |
| Stack table | ESLint + dependency-cruiser, jscpd, Semgrep, "all run by `codebase verify`": as written. | Pass |

**Post-design re-check**: pass against constitution v1.3.1.

## Project Structure

### Documentation (this feature)

```text
specs/005-architecture-checks-verify/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md  tasks.md
├── contracts/ (cli-verify.md, check-list.md, evidence-report.md, seeded-violations.md)
├── research-raw.json  prototypes/        # research outputs
└── checklists/requirements.md  work-log.md
```

### Source Code (repository root)

Nothing below exists yet; it is built during implementation.

```text
packages/cli/src/                        # standard library only
├── main.ts                              # + dispatch `verify`, help text
├── verify.ts                            # the command: arguments, flow, exit status
├── check-list.ts                        # read and validate codebase.checks.json, target detection
├── run-checks.ts                        # processes: no shell, timeout, needs, tools, always
├── findings.ts                          # adapters: tsc, eslint, vitest, playwright, findings, exit
├── report.ts                            # schema v1, rules table, Markdown, atomic write
└── fingerprint.ts                       # sha256 list of files the root .gitignore does not ignore
packages/cli/tests/                      # + verify-*.test.ts (check list, run, findings on recorded
                                         #   output, fingerprint, report, command), app-runner.test.ts,
                                         #   verify.e2e.test.ts, seeded-helpers.ts, seeded-*.e2e.test.ts
                                         #   (rule3, boundaries, lint, scans, ci),
                                         #   ci-equals-verify.e2e.test.ts, ci-compose.e2e.test.ts
packages/checks/                         # @codebase/checks 0.1.0 (vendored into apps)
├── package.json                         # exports "./eslint"; bin "codebase-check"
├── eslint/index.js                      # plugin "arch": no-direct-request, no-handwritten-route,
│                                        #   no-page-types, page-content, no-silencing; configs.recommended
├── bin/codebase-check.mjs               # boundaries | duplication | security | silencing | app-loads
├── lib/                                 # one module per check program + the findings writer
└── tests/                               # rule cases, check programs on fixtures
scripts/primitives-release.ts            # + third package (checks)
templates/web-business/                  # template version 4
├── codebase.checks.json                 # the check list (17 entries)
├── template.json                        # version 4, checks 0.1.0, + the check list in `substitute`
├── scripts/checks.mjs  scripts/wait-healthy.sh  scripts/ci.sh (short: step 0, then the runner)
├── .dependency-cruiser.cjs  .jscpd.json  .semgrepignore  config/semgrep-rules.yml
├── eslint.config.js  package.json  .gitignore  .dockerignore  README.md
├── .github/workflows/ci.yml             # + pinned Semgrep install step
└── vendor/codebase/codebase-checks-0.1.0.tgz
specs/003-app-shell-workspace/contracts/ # shell-layout.md (files, root scripts, CI steps), cli-new.md note
```

**Structure Decision**: one vendored check package with two entry points [D1], so
`vendor/codebase` gains one file and the app's CI and verify run the same check code. The verify
files stay flat in `packages/cli/src` so 003's determinism test changes only its allowlist scope.

## Size

| Work package | Days |
| --- | --- |
| Check package skeleton, release wiring, vendoring | 0.4 |
| Verify command: list, validation, runner, statuses, exit codes | 1.1 |
| Report: adapters, schema v1, Markdown, fingerprint, determinism | 1.1 |
| App runner, CI script, workflow, compose project | 0.6 |
| Rules 1, 6, 7 and the import half of rule 5 (dependency-cruiser config and wrapper) | 0.6 |
| Rule 3 (type-level mapping, app-load check) | 0.3 |
| Lint plugin: rule 5 b, c, d, rule 6 page content, silencing rule | 1.0 |
| Rules 9 and 10 and the silencing search | 0.6 |
| Seeded-violation and CI end-to-end tests | 0.75 |
| Template version 4 release, pinned tests, READMEs, 003 contracts | 0.6 |
| Bootstrap evidence, fresh-app verify report, review fixes | 0.5 |
| **Total** | **7.55** |

Range 6.5 to 9, inside M (10). All figures are estimates from research, none measured, and only
one research report was independently reviewed. A size checkpoint task sits after the rule checks,
as in 004. First cut if over: the silencing text search (keep `noInlineConfig`, the lint rule and
`--disable-nosem`), recorded as a 005b follow-up.

The table was written before the three analyses. They added tests inside existing tasks (interrupt
cases, the port and developer-stack test, seeded cases run two ways, the allowed import path) and
the interim "not built yet" marks. That work is not in the table. A rough allowance is 0.25 to
0.5 day (an estimate by the agent, not measured), which keeps the total inside the range above;
the size checkpoint (T039) is where it is checked.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Planned, tasked and implemented while its dependency 004 is not Done (FR-007) | Owner request; owner exception of 2026-12-09 for the implementation (T001) | Waiting for 004's hours log would hold 005 back for a task only the owner can do. |
| Two tools report one import (rule 5 from lint, rule 7 from dependency-cruiser) | The constitution names dependency-cruiser for rule 7; lint needs the framework import to catch hand-written routes outside modules | Making the rules disjoint would report a controller inside a module only as rule 7 (research R1). |
| A wrapper program around dependency-cruiser and Semgrep | Neither tool can write a full report and exit non-zero only on a real failure in one run (probed) | Bare commands would let the app's CI pass on violations. |

## Blockers and Risks

1. **004 not Done (FR-007).** Nothing in 005 was to be built until T062 of 004 is done or the
   owner records an exception. The owner recorded the exception on 2026-12-09; T062 stays open.
2. **Unprobed design points**, each with a proving task before the work that depends on it: the
   `@codebase/checks/eslint` sub-path through a vendored tarball; the rule 3 app-load check and its
   file lookup; the real Docker entries under verify and the 5-minute target; the separate compose
   project and its own port; `codebase-check` run through `pnpm exec` in a generated app; the
   hosted Semgrep install (owner task).
3. **Research trust.** Eight of nine reports were not independently reviewed; the first task of
   each rule check is its failing test.
4. **Format drift.** Seven tools' outputs are read (four by verify's adapters, three inside the
   check programs); each reader is tested on recorded output and
   unreadable output is "could not run", never a pass.
5. **The check list is an editable app file.** A weakened command turns CI and verify green
   together; verify refuses a list that leaves a rule uncovered and the report shows every command.
6. **Run time of the end-to-end suite.** 24 seeded cases; each runs its owning check, not the full
   CI (owner answer): once through the app's runner and once through the runner module for the
   rule label, plus one CI run for each of the 8 steps that own a rule.
7. **Interim template state.** The template gets its new dependencies and vendored package early
   (task T058) so end-to-end tests can install generated apps; every later change to
   `packages/checks` or the template is repacked and relocked before end-to-end tests run. Until
   every rule check is added, the list marks the missing rules as not built yet, owned by spec 005
   [D20], so verify accepts it; a test pins that the released list has no such mark.
8. **Template version 4** changes what 003's open owner tasks (T041, T055) run against, and 005b
   will release version 5.
9. **One CI or verify run per machine at a time.** The CI compose project and port 3100 are fixed
   [D7]; a taken port fails the step that starts the containers, naming the port. The toolkit's
   own end-to-end files already run one at a time.
