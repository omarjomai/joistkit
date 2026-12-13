# Research: Architecture Checks and `codebase verify` (spec 005)

**Date**: 2026-12-09 | **Spec**: [spec.md](spec.md) | **Status**: research finished; plan not started.

Nine topics were researched by agents working in scratch copies only. Nothing in the repository's
code or templates was changed, and no container was started. Each topic's full report (the exact
configuration, commands, probe log, seeded violations, risks and open questions) is in
[research-raw.json](research-raw.json) under the key given in each heading. This file is the
summary: one decision per topic, then what the topics disagree on, the size, and the decisions
that wait for the owner. The working prototypes and their case matrices are saved in
`prototypes/<topic>/` (293 files).

**How far to trust this**: only the rule 8 report had an independent review. The other eight are
each one agent's work, unreviewed. Every effort figure is an estimate. Rule 3 (type level) had no
research topic: its mechanism (the app refuses to load an operation without a policy, and the
generated-files check loads the app) is inferred from 004's code, not probed.

"Probed" means a command was run and its output recorded in the raw report. Figures marked as
estimates were not measured.

## R1. Import boundaries: rules 1, 6, 7 and the import half of rule 5 (`boundaries`)

- **Decision**: dependency-cruiser 18.9.0 (exact pin; 18.9.1 would need a release-age exclusion) as
  a root dev dependency of the app, one config file at the app root, one run over both apps. A
  module is `apps/api/src/<module>/` or `apps/web/src/<module>/`; cross-module imports pass only
  through `server/public.ts` or `web/public.ts`; module server code may not import the HTTP
  framework or UI code; module web code may not import server source, the generated client or a
  request library.
- **Rationale**: it is the tool the constitution names, it works with TypeScript 6.0.3 and the
  template's imports without a tsconfig, and one seeded violation per rule failed as expected
  (probed in a generated app with a second module).
- **Alternatives rejected**: ESLint import rules (need a new plugin or many per-folder overrides,
  and do not resolve the template's `.js` import suffixes or re-exports by themselves); two runs
  with one config per app (not needed, and web-to-server edges are harder to see); an allow-list
  for web modules (stricter, but needs upkeep per app).
- **Limits**: dependency-cruiser reports no line numbers, so verify looks the line up itself. The
  existing `system` module needs no `public.ts` until something imports it.
- **Effort**: 1.25 days including its verify adapter and seeded tests (0.6 of it is its own row).

## R2. Lint rules: rule 5 (b, c, d), rule 6 page content, home locations, silencing (`lint-plugin`)

- **Decision**: one small ESLint plugin with named rules (namespace `arch`), not configuration
  only. It covers direct request calls in web code, hand-written routes, API types in page and slot
  files, page content, the home location of each of the 12 primitives, and inline disable comments
  (`noInlineConfig` plus a rule that reports the comment). Each rule carries its architecture rule
  number, so verify maps findings without a table.
- **Rationale**: a second core `no-restricted-syntax` block silently replaces the design-system
  block (probed), which FR-012 forbids. With named rules, nothing can replace anything: rule 5 and
  rule 8 findings appeared together on one line (probed with design-system 0.2.0 on Windows and
  Linux, and with the rule 8 prototype on Windows).
- **Proof**: the 535-line prototype passed 16 seeded cases with identical findings on Windows and
  in WSL.
- **Limits**: rule 5 c is pattern-based: it misses aliased calls and middleware imported from
  another file. The silencing rule needs a style-sheet visitor (found in this run; not yet inside
  the plugin).
- **Effort**: 1.75 days (rule 5 about 0.9, locations 0.4, silencing 0.4).

## R3. Rule 4: tenant tables only through the scoped access (`rule4`)

- **Decision**: one typed ESLint rule (typescript-eslint with type information) inside the app's
  lint step. No new dependency and no change to spec 004's package.
- **Rationale**: on a 56-case matrix it flagged 47 of 48 planted raw accesses and none of the 8
  legitimate uses, with the same findings on Windows and in WSL.
- **Alternatives rejected** (all probed): a rule without type information (faster, but missed 10
  evasion cases); a type-level change in `@codebase/primitives` (it changes spec 004's package); a
  Semgrep rule (no finding in 20 case files); banning the raw transaction outright (it flags every
  legitimate use, so exceptions would become routine).
- **Exceptions**: entries `{ rule, files, reason }` in the app's check configuration, turned into
  "rule off for these files" blocks (probed). Inline comments fail.
- **Limits**: it is a guard, not a security boundary. One planted case still passes (a table passed
  through `unknown` and a cast to `never`), and SQL text built at run time is not seen. Spec 006's
  isolation test remains the run-time proof.
- **Order**: typed lint needs `packages/contracts` built first (probed: it fails on the template's
  own health operation otherwise).
- **Effort**: 1.75 days (range 1.5 to 2.5).

## R4. Rule 8: design-system lint without the known gaps (`rule8`, reviewed)

- **Decision**: turn the design-system lint config into a real plugin with five named rules
  (`ds/*`), applied to script files (strings, class names, style objects) and to style sheets
  through `@eslint/css` 2.0.1. No stylelint and no second tool.
- **Review result**: the approach held. Three details changed: the script globs must cover every
  script extension (as written, a `.jsx` file with `className="ml-2"` passed); a list of prototype
  fixes; effort 3.0 → 2.0 days. The Linux run that the first report skipped is done: 107 cases and
  31 seeds behave as on Windows, about 1 second per lint run.
- **Limits**: false positives with no inline escape, for example the text "Order #1234" reads as a
  hex color and a prop named `dir` reads as a text direction. Named colors (`red`) pass.
- **Effort**: 2.0 days, an estimate: 1.25 for the documented gaps (style objects, style sheets),
  0.75 for the extra forms. Cut 1 gives back only 0.45 to 0.65 day.

## R5. Rules 9 and 10: duplication and security scan (`dup-sast`)

- **Decision**: jscpd 5.4.3 as a dev dependency (no release-age exclusion) with the benchmark's
  values copied (50 tokens, 5 lines); Semgrep 1.180.0 with the frozen rule file copied into the app
  (1.7 MB, 597 rules), run offline. Neither tool is run as a bare command: a small adapter reads
  each tool's JSON and decides pass or fail.
- **Rationale**: for Semgrep the JSON must decide: the exit-code flag fails a clean app on the
  standing medium finding, the severity filter hides the lower findings the spec wants listed, and
  the recommended command exits 0 even with high-severity findings (probed). jscpd's exit code is
  usable (clean, clone, tool error), but its ignore markers are not, so it also runs behind the
  adapter. An app-level `.semgrepignore` is needed: Semgrep's built-in list silently skips test
  folders (probed).
- **Silencing**: jscpd ignore markers cannot be switched off, and a marker in either file of a pair
  hides the clone, so a text search for markers is part of the check. Semgrep gets
  `--disable-nosem`, and a nested `.semgrepignore` is searched for as well.
- **Results on today's code**: toolkit 0 clones in 187 sources; Semgrep 0 high, 4 medium with tests
  in scope.
- **Unproven**: the hosted CI install step, Semgrep on native Windows, both tools inside a git
  repository.
- **Effort**: 0.5 day, plus about 0.25 inside the silencing and seeded-test rows.

## R6. Rule 11: declared invariants exist as database constraints (`rule11`)

- **Decision**: one check that applies the app's migrations to an in-process PostgreSQL (PGlite: no
  Docker, works on Windows) and compares the database catalog with what each entity declares:
  required, unique, references, the organization column. An optional second part fails when
  `db:generate` would write a new migration.
- **Rationale**: only this catches both seeded cases. Comparing snapshots missed every hand-edited
  migration (0 of 9), and `drizzle-kit check` caught neither case.
- **Proof**: 37 seeded cases gave the same result on PostgreSQL 17.5 (WSL) and 19.0 (Windows), in
  2.2 to 6 seconds per run. A finding names the file, line, entity and field.
- **Changes**: none to spec 004's package. The app's API package gets PGlite and the check package
  as dev dependencies.
- **Limits**: PGlite is not the production engine; the end-to-end step on the real database image
  stays the proof that migrations run there.
- **Effort**: 1.2 days (range 1.0 to 1.4).

## R7. The verify command, the report and the app's CI (`verify-cli`)

- **Decision**: one JSON list in the app, `codebase.checks.json`, with two readers. The app's own
  70-line runner (`scripts/checks.mjs`) is what CI calls and stops at the first failure.
  `codebase verify` reads the same list, runs every entry, turns each tool's output into findings
  (rule, file, line), and exits with a new status 5 when a check failed or could not run. The list
  also records the template version, so verify can refuse apps from versions 1 to 3.
- **Rationale**: one list means CI and verify cannot disagree (FR-023), and the app needs nothing
  from the toolkit to run its CI. A prototype with the real tools in WSL showed the same commands
  in both readers, all six planted violations in one verify run, and reports that are byte-identical
  outside the run-details section.
- **Report**: JSON plus a Markdown summary in `.codebase/`, removed at the start of each run; a
  deterministic part with a fingerprint of the checked files, and a separate run-details section.
- **Contract change**: the CI step list becomes "step 0 plus the entries of the list" (provisionally
  steps 0 to 18), so 003's shell-layout contract and its step-list test change.
- **Risk**: verify runs `docker compose down -v` in the app's own compose project, so it would
  delete the database of a stack the developer started. A separate compose project for CI and
  verify avoids it (probed only with `docker compose config`).
- **Unproven**: the real Docker entries (only stand-ins ran), so SC-006 (5 minutes) is an estimate
  of 60 to 75 seconds for a new app, not a measurement. The rule 3 mapping: no policy-less
  operation was planted, and the suppression case would currently be labelled rule 5.
- **Effort**: 2.8 days (command 1.1, report 1.1, CI wiring 0.6).

## R8. Verify on the toolkit repository (`toolkit-verify`)

- **Decision**: the same command reading a second check list at the toolkit root, with six checks:
  typecheck, design-system lint, duplication, security, unit tests, end-to-end. The toolkit needs
  jscpd, three small config files and a root lint config. It depends on nothing in the benchmark kit.
- **Where it runs**: only the run in the WSL copy can pass. On Windows, Semgrep, Docker and rsync
  are missing, so those checks report "could not run".
- **Run time**: the five checks without Docker take 44 to 48 seconds in WSL (probed). The end-to-end
  suite is about 293 seconds as a sum of per-file times; total about 5 min 45 s today, estimated at
  9 to 14 minutes once 005 adds the seeded cases.
- **Report**: rules only an app can break are shown as covered by the end-to-end suite; a tag in
  the test names maps tests to rules (proven on a stand-in suite only).
- **Effort**: 0.7 day; a smallest version of about 0.3 day keeps all six checks.

## R9. Template version 4 and the size of 005 (`template-release`)

- **Decision**: template version 4 adds dependency-cruiser, jscpd, one new vendored check package
  (working name `@codebase/checks`: the lint plugin plus a `codebase-check` command for the checks
  that are not lint), the check list, the Semgrep rules file and the config files. The release
  sequence and the pinned tests that change are listed in the raw report.
- **Lock growth** (probed): 508 → 551 entries; no new release-age exclusion, no peer warning.
- **Effort**: 0.9 day for the release and docs.

## Where the topics disagree (the plan must settle these)

| Point | Topic A | Topic B | Suggested resolution |
| --- | --- | --- | --- |
| jscpd version | template-release, toolkit-verify: 5.4.0 (the benchmark's) | dup-sast: 5.4.3 (the one fully probed) | 5.4.3; 5.4.0 behaved the same wherever both ran |
| CI steps | template-release: 0 to 13 | verify-cli: 0 to 18, all from the list | verify-cli's; it owns the list |
| Home of the lint rules | lint-plugin probed its own package | template-release: one `@codebase/checks` package | one package, lint as a sub-path (sub-path import unprobed) |
| Home of rule 8's rules | rule8: design-system lint package 0.3.0 | template-release: could live in the check package | owner decision 4 |
| HTTP framework ban | boundaries' list (express, nest, fastify) | lint-plugin's list is wider (koa, hono, `node:http`) | the constitution names dependency-cruiser as rule 7's enforcer, so widen its list to match lint's and accept two findings for one import (boundaries' choice), or propose an amendment |
| `--max-warnings 0` | rule4: needed | lint-plugin: not needed (every disable comment is already an error) and harmful for some block comments | one answer for the shared lint command; lint-plugin's was probed more widely |
| Plugin namespace | rule4: `codebase/` | lint-plugin: `arch/` | one namespace for the check package's rules |
| `.semgrepignore` | dup-sast adds one at the app root | template-release's file list lacks it | add it to the version 4 file list |
| `import type` from the generated client in web modules | FR-010 bans the import | FR-009 (d) says page types come from the generated client | owner decision 15; both variants probed |
| PGlite placement | template-release assumed root dev dependencies only | rule11: dev dependency of the API package | rule11's |
| Semgrep rules for the toolkit | toolkit-verify: use the template's copy | depends on the template keeping the full file | owner decision 8 |
| Rule 3 in the report | no topic owns the mapping | verify-cli would label the suppression case rule 5 | the plan adds a rule 3 entry: the load check, with its own seeded case |

## Size against roadmap size M (10 days)

**The topic's finding.** The template-release topic's table, built before the other topics
finished, gives 10.25 / 12.1 / 13.85 engineer-days (low / likely / high). With all three of the
spec's cuts it gives 10.35 days (range 8.8 to 11.9): still over M, with no margin.

**A roll-up made while writing this summary (not a topic's finding).** The finished topics raise
some rows: rule 8 from 1.05 to 2.0 (overlaps already removed by its review), rule 4 from 0.9 to
1.75 (of which about 0.5 to 0.75 overlaps the template, seeded-test and evidence rows), and small
amounts for rules 9 to 11 and toolkit verify; the verify rows overlap other rows by about 0.45.
That puts the likely total at about **13 to 14 days**. All of it is estimated, none measured.

Either way, **005 as specified does not fit size M, and the spec's cut list is not enough.**
Roadmap SC-003 requires a split before implementation when a spec exceeds 2 engineer-weeks. This
is owner decision 1.

## Owner answers (2026-12-09)

The owner answered every decision below with option a. Decision 1: split; 005 keeps verify, the
report, the check list and CI and rules 1, 3, 5, 6, 7, 9, 10; spec 005b
(`specs/005b-rule-checks-toolkit-verify/`) takes rules 4, 8, 11, the location checks and toolkit
verify. Decision 17 no longer applies. The answers are recorded in both specs' Clarifications.

## Decisions (answered: all a)

1. **Size.** a) Split 005 as 004 was split, for example: 005 keeps verify, the report, the app's
   CI list and the cheaper rules (3, 5, 9, 10, the import rules 1, 6, 7); a new 005b takes rules 4,
   8, 11, the location checks and toolkit verify. The partition is a suggestion, not a research
   finding. A split costs a second template release, and the bootstrap evidence clause stays until
   toolkit verify lands in 005b. b) Keep one spec and record a size exception of about 13 to 14
   days. Recommended: a.
2. **Rule 4 limit.** a) Accept that one laundering trick and run-time SQL text are not seen, state
   it, and rely on 006's isolation test. b) Also ban `as never` and `as unknown as` casts in module
   server code (about 0.25 day, more false positives). Recommended: a.
3. **Stricter typing for API source.** a) Switch on the five `no-unsafe-*` lint rules, so a table
   cannot hide behind `any` (0 findings on today's code). b) Leave them off. Recommended: a.
4. **Home of rule 8's rules.** a) The design-system lint package, released as 0.3.0 (the starter
   lint grows from 43 to about 370 lines). b) The new check package; design system stays 0.2.0.
   Recommended by the topic: a.
5. **What cut 1 removes, if it is applied.** a) Only the two extra rules (color functions, hand-set
   direction). b) Every extra form. Recommended: a.
6. **Rule 8 scope details** (five small ones; recommended answers in the raw report): test files
   under web source out of scope; `dir="auto"` allowed; named colors pass; every hand-written
   length other than 0 and 1px fails; `index.html` not covered. a) Accept the recommendations.
   b) Decide each one.
7. **Duplication threshold.** a) Keep 50 tokens and 5 lines, exactly the benchmark's; the tool's
   effective limit is then 6 lines. b) Set 4 lines so every 5-line copy fails. Recommended: a.
8. **Semgrep rules file.** a) The full frozen file (1.7 MB) in every app, and the toolkit scans
   with the template's copy. b) A reduced file for apps (about 150 of the 597 rules apply), which
   breaks parity with the benchmark. Recommended: a.
9. **Rule 11 engine.** a) PGlite 0.4.6 (PostgreSQL 17, same major version as the app's database;
   a finished release line). b) PGlite 0.6.1 (PostgreSQL 19, maintained). Recommended: a. Accepting
   PGlite at all (about 27 MB of dev dependency per app) is part of this; the alternative is a real
   database container, which needs Docker and about 0.4 day more.
10. **Rule 11 and other drift.** a) Also fail when a migration is missing for a change that is not
    a constraint. b) Constraints only. Recommended: a.
11. **003 contracts.** a) Allow editing 003's shell-layout and CLI contracts for the list-driven CI
    steps, with the step-list test updated. b) Keep the step list 0 to 9 fixed (breaks FR-023 and
    FR-024). Recommended: a.
12. **Compose project for CI and verify.** a) Their own project, so they can never delete a
    developer's database. b) Keep 003's single project. Recommended: a.
13. **Proof of toolkit verify.** a) Unit tests on a small fixture plus one recorded run. b) A
    permanent end-to-end test on a copy of the toolkit (about 1 more minute per run). Recommended: a.
14. **How toolkit changes carry their report.** a) Paste the Markdown summary into the spec's
    evidence file. b) Keep it only in `.codebase/`. Recommended: a.

15. **Types from the generated client in web modules** (the spec contradicts itself here).
    a) Allow `import type` only, so pages can name API types while values stay banned (probed).
    b) Ban every import, as FR-010 is written; page types then come only through the page
    primitives. Recommended: a.
16. **Seeded-violation tests.** a) One run of the owning check per violation, plus one full CI run
    per check step. b) A full CI run per violation, as SC-001 can be read (much longer end-to-end
    suite). Recommended: a.
17. **If toolkit verify must be cut** (only if decision 1 is b with cuts). a) The smallest version
    (about 0.3 day; all six checks stay and the bootstrap clause can end). b) The spec's full cut 3
    (saves about 0.7 day; the clause stays for toolkit changes). Recommended: a.
18. **Boundary details** (from the boundaries report's open questions; recommended answers there):
    rule 7 covers the whole server-side module folder, not only `server/`; app wiring files other
    than the four composition files may import module internals; the import ban of rule 5 (d) also
    applies to web tests; whether `node:net` and HTTP clients count as the server's network layer.
    a) Accept the report's choices. b) Decide each one.

Also still open from 003: the package manager's release-age setting. The new packages need no
exclusion under the current setting.

## Not proven by this research

- The real Docker steps under verify, and so the 5-minute target (SC-006).
- The hosted CI workflow (needs a repository and a login; an owner task, as in 003).
- Semgrep on native Windows.
- The checks packed together in one real package inside a generated version 4 app.
- Rule 8's review fixes as plugin code, and the design-system 0.3.0 release with the toolkit suites.
- Rule 3 at type level as a whole: no topic covered it, and no policy-less operation was planted.

## Plan decisions (2026-12-09, for 005 after the split)

These settle the disagreements and open questions above for the trimmed spec. Each is a decision
of the plan, not a research finding; "unprobed" means a task proves it before work builds on it.

- **D1. One check package.** `packages/checks` → `@codebase/checks` 0.1.0, vendored as
  `vendor/codebase/codebase-checks-0.1.0.tgz`. It exports the lint plugin as
  `@codebase/checks/eslint` (namespace `arch`) and the command `codebase-check`. *Rationale*: one
  vendored file; CI and verify run the same code. *Alternative*: a separate plugin package (what
  was probed); rejected to keep one release unit. The sub-path import is unprobed.
- **D2. Which tool owns which ban.** dependency-cruiser: rule 1, rule 7 (HTTP and UI, with the
  HTTP list widened to the lint plugin's), web code importing server source (rule 5 d), a web
  module importing a request library or a value from the generated client (rule 6; type-only
  imports allowed). Lint: request calls (5 b), routes and the framework import outside the server
  entry (5 c), API types in pages (5 d), page content (6), silencing comments. The prototype's
  dependency-cruiser rule for the framework import outside the server entry (a rule 5 rule) is
  dropped: lint owns it. An HTTP framework import inside a module still gives two findings (rule 5
  from lint, rule 7 from dependency-cruiser); both are true. *Alternative*: disjoint rules; rejected (R1).
- **D3. Rule 3.** Type level: the API typecheck's "policy is missing" error is mapped to rule 3.
  Behind a suppression or cast: a new check program, run from the app root as
  `codebase-check app-loads apps/api`, loads the built app and reports "a policy is required" as rule 3, with the operation's file found from its name
  (fallback: the app definition file, line 1). The generated-files check needs `app-loads`, so a
  load failure is never mislabelled as a stale generated file. Unprobed.
- **D4. jscpd 5.4.3**, config as in R5 (exit status 3 for clones). **D5. Semgrep 1.180.0**, the
  full rule file, a root `.semgrepignore`, the result read from the JSON by the wrapper.
- **D6. CI steps.** Step 0 is the preflight; steps 1 to 17 are the check-list entries: install,
  build-contracts, typecheck-api, app-loads, generated-current, typecheck-web, lint, boundaries,
  duplication, security, silencing, unit-tests, image, up, healthy, e2e, down (always runs).
- **D7. Compose project and port.** The Docker and end-to-end entries set
  `COMPOSE_PROJECT_NAME=<app>-ci` and `APP_PORT=3100` (the template's compose file and end-to-end
  configuration already read `APP_PORT`; the app itself keeps 3000). CI and verify therefore run
  while the developer's app is up, and never stop or remove it (owner answer, 2026-12-09).
  Unprobed beyond `docker compose config`; 003's test that reads the compose project label changes
  with it. The app name reaches the list by the template's existing substitution: the template
  file holds `__APP_NAME__-ci` and `codebase.checks.json` joins the `substitute` list of
  `template.json` (`codebase new` reads that list; no CLI code changes). Both readers read the
  literal value. The port is fixed (owner answer, 2026-12-09): an entry's `env` wins over the
  caller's, so a dev shell that sets `APP_PORT` cannot move CI onto the dev port. Limit: one CI
  or verify run per machine at a time; a busy port 3100 fails the `up` entry, naming the port.
  *Alternative*: a separate override variable; rejected as configuration nobody needs yet.
- **D8. Interrupt.** No report is written; exit status 5; with `--json` the error code is
  `INTERRUPTED`. No sixth exit status.
- **D9. Files changed during the run.** The result is failed, with the reason in the report.
- **D10. Labels outside the twelve rules.** `build`, `typecheck`, `lint`, `tests`, `e2e` and
  `silencing` count as the "rule" of a finding (SC-005). A check that cannot name a location
  (`exit` format) has a fixed `file` in its list entry and reports line 1.
- **D11. No single-check flag** on `codebase verify`. Tests run one check through the app runner
  (`node scripts/checks.mjs <id>`) and through the runner module directly. The app runner gives
  the exit status the app's CI sees; the runner module with the adapters gives the findings with
  their rule label, which for the typecheck, lint and generated-files checks exists nowhere else.
  A subset run of the app runner checks only the tools its entries name and does not add `needs`.
- **D12. `healthy`** stays its own entry: today's 120-second loop moved unchanged into
  `scripts/wait-healthy.sh`.
- **D13. Timeouts.** 600 seconds per entry; 900 for install and image build.
- **D14. `--max-warnings 0` is not used.** Disable comments already fail as errors.
- **D15. Type-suppression comments are not silencing.** The spec does not ban them; the policy
  case is covered by D3.
- **D16. Existing fixture tests stay.** `web-client-only.test.ts` and `pages-only.test.ts` keep
  checking the toolkit fixtures; the plugin's own tests are added beside them.
- **D17. Tests beside source are not exempt** from the lint rules; only test folders are. The
  app's README says so.
- **D18. No list-integrity note** in the report in 005 (follow-up).
- **D19. `@tanstack/react-query` is allowed in web modules**; it cannot reach the server without
  the generated client.
- **D20. The list is valid while 005 is being built** (owner answer, 2026-12-09). The first list
  (12 entries) cannot cover rules 1, 6, 7, 9 and 10, and verify refuses a list that leaves a rule
  uncovered (FR-018). So that list marks them in `notBuilt` with spec `005`, and each entry names
  only the rules it really checks (`typecheck-api` 3, `generated-current` 5, `lint` 8). The task
  that adds a rule's first check removes its interim entry. Rules 3, 5 and 6 can be checked in
  part until all their groups land; no report from that state is used as evidence. The released version 4
  has no entry of spec `005`, pinned by a test. Verify does not refuse a list in which a rule has
  both a check and such an entry: the standing rule of the task list and the release pin (T042,
  T044) cover it, and no extra validation is added for a state that never ships. *Alternative*: move verify's end-to-end test behind
  the rule checks; rejected, it would leave the command unproven for a whole phase.
