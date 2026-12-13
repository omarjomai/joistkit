# Work Log: 005 Architecture Checks and `codebase verify`

## Resume note

- **State (2026-12-09)**: 005 is Ready in documents: spec (trimmed by the split), `plan.md`,
  `research.md` (plan decisions D1–D20), `data-model.md`, `contracts/`, `quickstart.md` and
  `tasks.md` (60 tasks, T055 done). The owner answered the first analysis with "all a": every fix
  is applied, and the constitution is amended to v1.3.0 (verify runs the rules that have a check
  and lists the rest; the bootstrap clause ends with 005b; graph from 011; `--affected` from 012;
  run details excluded from determinism). A second read-only analysis found 0 critical, 0 high,
  4 medium and 5 low. The owner answered "1a, 2a": all are applied to the documents (still 60
  tasks), except the sentence "runs all twelve" in `Codebase v1 Spec.md`, which stays as it is.
  The constitution is now v1.3.1 (wording-only patch). A third read-only analysis, run after
  those fixes, found 0 critical, 1 high, 5 medium and 7 low. The owner answered "1a, 2a, 3a":
  all are applied (D20: the list stays valid while 005 is built; port 3100 fixed with its limit
  written down; still 60 tasks). A fourth read-only analysis then found 0 critical, 0 high,
  0 medium and 7 low; the owner had them applied as wording edits (no further analysis round).
- **Implementation (2026-12-09 and 2026-12-10)**: started under the owner's exception to FR-007
  (T001). **All agent tasks are done (58 of 60, 2026-12-10)**; only the owner's T056 (hosted CI
  run with the Semgrep step) and T057 (hours) are open, so 005 stays In progress until the owner
  closes them. Final green state (evidence row 26, on the final tree): Windows typecheck pass, 686 unit
  passed and 2 skipped (POSIX-only); WSL typecheck pass, 688 unit passed, 110 end-to-end passed
  (19 files, every suite of 003, 004, 004b and 005); hash 65 lines, identical on both; verify on
  a fresh app 54 s (45 s in an earlier run); toolkit Semgrep 0 high, jscpd 0 hand-written clones. The independent review
  (T053) found 9 issues: 8 fixed with tests, 1 left as a 005b follow-up (rules-table wording).
  Vendored check package a75aae2b…3ecb, template lock 03404f55…71e9.
- **Next**: the owner's T056 and T057; then 005 can be marked Done in the roadmap. 005b's plan
  comes next (its follow-ups are listed below).
- **Scratch helpers** (not in the repository; they can be rewritten): the WSL scripts and the
  recording scripts of this spec are in the session scratch folder `p005i/` (`wsl-env.sh`,
  `e2e.sh`, `record.sh`, `rec-pw.sh`, `fixtures.py`, `tick.py`).
- **Running in WSL**: load Node 24 (`source ~/.nvm/nvm.sh && nvm use 24`) and set
  `LD_LIBRARY_PATH=$HOME/.local/pw-libs/root/usr/lib/x86_64-linux-gnu` (the Playwright browser
  needs it; there is no sudo) and `PATH=$HOME/.local/bin:$PATH` (Semgrep 1.180.0 is there), then
  `bash scripts/sync-wsl.sh` and, in `~/codebase-kit`,
  `pnpm exec vitest run --config vitest.e2e.config.ts [file]`. Logs of this spec's runs are in
  `~/t005-logs`.
- **pnpm note**: after adding a workspace package, `pnpm install` may answer "Already up to date"
  without recording it; `pnpm install --fix-lockfile` records it.
- **Size**: plan estimate 7.55 engineer-days (range 6.5 to 9), inside M; an estimate.
- **Owner tasks left**: T056 (hosted CI run), T057 (hours). 004's T062 stays open.
- **How to resume**: run `/speckit-implement` for 005 (`.specify/feature.json` must point at
  `specs/005-architecture-checks-verify`) and continue at the first unticked task in `tasks.md`,
  in page order. A task is ticked only after its check passed. Evidence rows are in
  `evidence.md`. 005b has a spec only; its plan comes after 005 is built.
- **Environments**: as in 003, 004 and 004b. Unit tests run on Windows; the end-to-end steps run
  in WSL in the synced copy `~/codebase-kit` (`bash scripts/sync-wsl.sh`).
- **Leave alone**: the owner's other local containers, spec
  002 files, `~/t031`, `~/bench-kit*`.

## Decisions

| Date | Decision | By |
| --- | --- | --- |
| 2026-12-09 | Q1 = A (rule 4 as a check that needs no running app), Q2 = A (verify also checks the toolkit); both later moved to 005b | Owner |
| 2026-12-09 | After research, all option a: split into 005 and 005b; 003's CI contract and step-list test may change; own compose project for CI and verify; type-only imports from the generated client allowed; the other research recommendations accepted | Owner |
| 2026-12-09 | First analysis, all option a: every fix applied; CI and verify on their own port; seeded CI runs for the 8 steps that own a rule; constitution v1.3.0 approved | Owner |
| 2026-12-09 | Second analysis, "1a, 2a": fixes applied; `Codebase v1 Spec.md` left as it is; constitution v1.3.1 (wording) | Owner approved, agent applied |
| 2026-12-09 | Third analysis, "1a, 2a, 3a": the list stays valid while 005 is built (D20); port 3100 fixed with its limit; the other fixes applied | Owner approved, agent applied |
| 2026-12-09 | Exception to roadmap FR-007: 005 implementation may start before 004 is Done; 004's owner task T062 stays open (T001) | Owner |
| 2026-12-09 | The 7 low findings of the fourth analysis are applied as wording edits, with no further analysis round | Owner approved, agent applied |
| 2026-12-09 | Implementation choices not fixed by the documents: (1) verify's report arguments use the placeholder `{report}`, which becomes a file under `.codebase/tmp/`; (2) a tool in the list may have a `title` and a `ready` command (Docker: `docker info`), so the preflight keeps 003's messages; (3) the full run checks the tools that its entries name, so Semgrep is required only once the security entry exists; (4) a lint rule states its rule number in its metadata as `docs.codebaseRule`; (5) the typecheck entry maps to rule 3 only the TypeScript line "Property 'policy' is missing", not any mention of a policy; (6) the check package ships hand-written type declarations beside its plain JavaScript files, so the toolkit's typed tests can import them | Agent |
| 2026-12-10 | T053 review finding 4 (a rule's row says "passed" when its check failed only with findings for other labels) is not changed in 005: `contracts/evidence-report.md` defines that wording, the overall result is still failed, and a change needs a contract decision; it is a 005b follow-up. The owner may overrule | Agent |

## Size checkpoint (T039, 2026-12-10)

All work packages of Phases 1 to 4 are done: the check package and release wiring, the verify
command, the report, the app runner and CI script, rules 1, 5, 6, 7 (boundaries), rule 3
(app-loads), the lint plugin, rules 9 and 10 and the silencing search, and their seeded tests.
Left: the Phase 5 CI tests (written, not yet run), the final release, the documents, the evidence
and the review. Elapsed: about two working sessions of agent time; the owner has logged no hours,
so engineer-days cannot be measured (T057). Nothing points to a projection above 10 days, so the
cut (the silencing text search) is not applied and the work continues. This is the agent's
judgment, not a measurement.

## Effort log (OWNER, T057)

| Date | Hours | What |
| --- | --- | --- |

## Follow-ups for later specs (T052)

| Spec | Follow-up |
| --- | --- |
| 005b | Silencing in style sheets: the silencing search finds the duplication and scan markers in every file, but no check yet reports a style-lint disable comment; that comes with 005b's style checks |
| 005b | The location rule (rule 4 part "locations") is still a "not built yet" entry of the list |
| 005b | The report has no list-integrity note: an app that edits `codebase.checks.json` (drops or reorders an entry) is checked against its own list; 005b adds a note comparing the list with the template's |
| 005b | A duplication or scan marker in a script file is reported twice: by the lint rule `arch/no-silencing` (lint step) and by the silencing search. Both findings are right; 005b may keep one, to avoid a double finding |
| 005b | Rules table: a rule's row says "passed" when its check failed only with findings for other labels (a lint parse error, labelled `lint`, means rules 5, 6 and 8 were not checked on that file). This is what `contracts/evidence-report.md` says ("else `passed`"); the overall result is still failed. Proposal: such a row becomes "could not run". Needs a contract change, so it is left to 005b (T053 review, 2026-12-10) |
| 005b | Ctrl-C in the app's runner (`scripts/checks.mjs`) and a command stopped by a signal are proven by tests on Linux only (POSIX process groups and signals); on Windows the behaviour is not tested |
| 003 | 003's open owner tasks T041 (hosted CI run) and T055 now run against template version 4 (17 entries, Semgrep install step, CI compose project `<app>-ci` on port 3100); T056 of 005 is the same run |

### Release-age facts (T052)

The release-age setting (`minimumReleaseAgeExclude`) is unchanged by 005 in both the toolkit's and
the template's `pnpm-workspace.yaml`: the only entries are the eleven `typescript-eslint` 8.75.0
packages that 003 and 004 added. The new dev dependencies install under the current setting with
no exclusion: dependency-cruiser 18.9.0 (18.9.1 would have needed one, so it was not taken) and
jscpd 5.4.3, each with its own dependencies; `@codebase/checks` 0.1.0 is a vendored file, which the
setting does not apply to. Semgrep 1.180.0 is not an npm package: it is installed by `pipx` in CI
(pinned from `tools.semgrep.requires`) and by the developer, so the setting does not cover it; the
version pin is its only guard. The release-age setting itself stays an open owner question from 003.

## Log

| Date | Event |
| --- | --- |
| 2026-12-09 | Sources gathered (constitution, v1 Spec, roadmap, hand-offs from 003, 004 and 004b, current checks); spec written; Q1 and Q2 asked |
| 2026-12-09 | Owner answered Q1 = A and Q2 = A; spec updated; plan research started (nine topics, probes in scratch folders only) |
| 2026-12-09 | Research interrupted once by a session end and restarted; then stopped by the owner (usage limit). Finished topics saved to `research-raw.json`; WSL probe folders removed |
| 2026-12-09 | Paused again by the owner. Logs and probe files of the unfinished topics saved to `research-partial/`; rule 8 report saved to `research-raw.json` (unreviewed) |
| 2026-12-09 | Research resumed at the owner's request: one agent per unfinished topic, starting from `research-partial/`, plus a review and Linux run for the rule 8 report. Each finished report is merged into `research-raw.json` on arrival |
| 2026-12-09 | Topic toolkit-verify finished and merged into `research-raw.json` (4 of 9 final). Drafts of running topics are merged with `_state: draft` |
| 2026-12-09 | Topic dup-sast finished and merged (5 of 9 final) |
| 2026-12-09 | Topic lint-plugin finished and merged (6 of 9 final) |
| 2026-12-09 | Topic rule4 finished and merged (7 of 9 final). Still running: rule11, verify-cli, and the rule 8 review |
| 2026-12-09 | Topic rule11 finished and merged (8 of 9 final). Still running: verify-cli and the rule 8 review |
| 2026-12-09 | Rule 8 report reviewed, Linux run done, corrected report merged (effort 3.0 → 2.0 days; script globs widened). Only verify-cli is still running |
| 2026-12-09 | Topic verify-cli finished and merged: all 9 topics final in `research-raw.json`. Next: write `research.md`, delete `research-partial/`, stop |
| 2026-12-09 | All 9 research topics final; `research.md` written; prototypes copied to `prototypes/`; `research-partial/` deleted. Stopped before the plan, as the owner asked |
| 2026-12-09 | Owner answers (all a) recorded; 005 split into 005 and 005b in documents; roadmap updated. Stopped before the plan: usage limit reached |
| 2026-12-09 | Plan, design documents and tasks written for 005 after the split (57 tasks, 7.55 days estimated) |
| 2026-12-09 | Read-only analysis of spec, plan and tasks: 19 findings (5 critical, 4 high, 7 medium, 3 low); nothing applied. Stopped as the owner asked |
| 2026-12-09 | Owner answers on the analysis (all a) applied: tasks reordered (interim template release T058, step-list and compose tests T059/T060 moved next to the change), CI on its own compose project and port 3100, seeded CI runs for the 8 rule steps, counts fixed, roadmap paragraph corrected to 10–13 weeks; constitution amended to v1.3.0; T055 done |
| 2026-12-09 | Second read-only analysis: 0 critical, 0 high, 4 medium, 5 low; nothing applied. Stopped as the owner asked |
| 2026-12-09 | Owner answered "1a, 2a". Applied: the app name reaches the check list through the template's `substitute` list (T010, check-list contract, D7); interrupt cases added to T014, T018 and T024; the tick rule for tests written before their code; the whole end-to-end suite at the end of each Phase 4 group (T027, T030, T034, T038); plan risks renumbered, full sha256 of the rules file, `template.json` in the file tree; FR-004 points to FR-018; roadmap starter text for 005; constitution v1.3.1 (rationale wording). Left as it is by decision 2a: `Codebase v1 Spec.md`. Task count unchanged (60) |
| 2026-12-09 | Third read-only analysis (after the "1a, 2a" fixes): 0 critical, 1 high, 5 medium, 7 low; nothing applied; coverage 34 of 34 requirements. **High**: T010's interim 12-entry list leaves rules 1, 7, 9, 10 (and 6) with neither a check nor a "not built yet" entry, so the validation of T007/T008 refuses it; T024 and the Phase 3 checkpoint cannot pass before Phase 4 ends, and the whole-suite rule then also blocks T027, T030 and T034 (the second analysis missed this). **Medium**: (1) T060 does not name the image filter (`acme-portal-app`) or the two `--rmi local` calls of `shell-ci.e2e.test.ts`; with the CI project the "no image is built" assertion would always pass. (2) Seeded tests cannot get a rule label for tsc, eslint and exit checks through the app runner alone; T025 and "Phase 4 does not need US1" contradict the check-list contract and D11. (3) Port 3100 is fixed: nothing says what happens when it is busy, and a caller's `APP_PORT` (honoured by today's CI and used by the tests) stops applying. (4) Subset runs of the app runner: which tools the preflight checks and whether `needs` entries run first are not stated. (5) Clauses with no named test: an allowed import through a public entry (FR-006), a request library imported by a web module (FR-010), a missing policy hidden by a cast (FR-007), verify while the developer's app is up (T043 tests CI only). **Low**: spec and plan name constitution v1.3.0 as the reference (now 1.3.1); "8 steps that own a rule" counts `silencing`, whose rule list is empty; the spec says the checks' known limits are in the plan (they are in `research.md`); `fingerprint.exclude` in the data model has no user; the source of the report's `target.name` is not stated; `contracts/cli-verify.md` lists "interrupted" as a check result although no report is written then; T036 and T037 are marked parallel but both change the pinned hash line count |
| 2026-12-09 | Owner answered "1a, 2a, 3a". Applied: the interim list marks rules 1, 6, 7, 9, 10 as not built yet (spec 005) and each entry names only the rules it really checks; each rule group removes its marks; T024 checks the table of the list as it stands and T042 the contract's literal table (research D20, standing rule, FR-018). Port 3100 stays fixed: an entry's `env` wins over the caller's, one CI or verify run per machine at a time, a taken port fails `up` naming the port (D7, FR-023, T043). T060 names the image filter and the `--rmi` calls. Seeded cases run two ways (app runner for the exit status, runner module and adapters for the rule label), so Phase 4 needs T019 and T020. Subset runs of the app runner defined; root-script aliases name their entries. Tests added to existing tasks: allowed import through public entries, request library, cast, verify with the developer's app up. Lows fixed: constitution reference 1.3.1 in spec, plan and 005b; silencing counted in "8 steps"; limits in `research.md`; `fingerprint.exclude` removed; `target.name` source; "interrupted" removed from the result table; hash count note for T036/T037. Task count unchanged (60) |
| 2026-12-09 | Fourth read-only analysis (tasks.md re-read in full, the other files through the edits, plus an independent check): 0 critical, 0 high, 0 medium, 7 low; nothing applied; coverage 34 of 34 requirements. Lows: (1) the plan's size table (7.55 days) does not count the tests added by the three analyses; (2) the check-list contract does not say that a subset run starts `always` entries only when they are listed (a failing `pnpm test` must not call the compose clean-up); (3) T043 starts the developer's app on port 3000, which may be taken on the owner's machine (the other end-to-end files pass their own port, 43120 to 43140); (4) no contract says that tool report files are written under `.codebase/` (the prototypes do; anywhere else would change the fingerprint and fail every run); (5) FR-010 lists "imports server source", which FR-009 (d) already bans and which is labelled rule 5; (6) nothing refuses a list where a rule has both a check and a "not built yet" entry without a part (the release is pinned by T042/T044); (7) the plan's source tree names fewer test files than the tasks |
| 2026-12-10 | Implementation finished for the agent's part: Phase 5 tests passed (17), final release (identical bytes), jscpd clones removed, toolkit Semgrep 0 high, independent review (9 findings: 8 fixed with tests, 1 to 005b), full runs green on Windows and WSL (110 end-to-end), verify on a fresh app in 45 s, WSL cleanup. 58 of 60 tasks; T056 and T057 are the owner's |
