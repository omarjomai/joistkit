# Work Log: Joistkit open-source release (owner task, 2026-12-12)

Not a numbered spec: the owner's task to prepare the toolkit for publication as an open-source
project named **Joistkit** (npm scope `@joistkit`, checked free by the owner). Steps, in order: 1
rebrand, 2 documentation, 3 contributor files, 4 guidance for coding agents, 5 privacy and secret
scan, 6 stop and report. Guardrails: no git, no publishing, no keys or logins, pnpm only inside the
project, Docker only in WSL for the project's own containers.

## Resume note

- **State**: release preparation done (2026-12-13). The owner runs git init and the first local commit. Nothing deleted; no git commands were run here.

## Step 1: rebrand plan

**Where the old names are** (outside `node_modules`, `specs/`, `benchmark/`, `dist/`, `.specify/`,
`.claude/`, `.agents/`, `.impeccable/`; counted 2026-12-12): 282 files.

| Old | Where | New |
| --- | --- | --- |
| `@codebase/primitives`, `@codebase/web-primitives`, `@codebase/checks`, `@codebase/cli`, `@codebase/ds-tokens`, `@codebase/ds-components`, `@codebase/ds-patterns`, `@codebase/eslint-config-ds` | package names, imports (packages, template, reference app, tests, fixtures), generated clients (`declare module '@codebase/web-primitives'`), lockfiles | `@joistkit/…` (same suffixes) |
| root package `codebase-toolkit` | `package.json` | `joistkit` |
| CLI command `codebase` (`codebase new`, `codebase verify`), usage texts, error prefix `codebase:` | `packages/cli`, docs, comments, tests | `joist` (`joist new`, `joist verify`) |
| `codebase-check` (bin of `@joistkit/checks`, file `bin/codebase-check.mjs`), `codebase-gen` (bin of `@joistkit/primitives`) | package `bin` fields, check lists, scripts, docs, tests | `joist-check`, `joist-gen` |
| `codebase.checks.json` (an app's check list) | template, reference app, CLI (`LIST_FILE`), tests, docs | `joist.checks.json` |
| `.codebase/` (reports and scratch folder of an app; temp prefixes `codebase-…-`) | CLI, checks, template `.gitignore`/`.dockerignore`, tests | `.joist/`, `joist-…-` |
| `vendor/codebase/` and tarballs `codebase-<pkg>-<version>.tgz` | template and reference app vendor folders, `package.json` `file:` specs, release scripts | `vendor/joistkit/`, `joistkit-<pkg>-<version>.tgz` (what `pnpm pack` names `@joistkit/<pkg>`) |
| runtime tables `codebase_audit_entries`, `codebase_jobs` (and their index and check names), migration `0000_codebase_runtime.sql` | primitives (runtime tables, migration, queue, tests), template and reference app migrations and snapshots, app tests | `joist_audit_entries`, `joist_jobs`, `0000_joist_runtime.sql` |
| `x-codebase-policy` (OpenAPI extension) | generator, generated `openapi.json` files, tests | `x-joist-policy` |
| `CodebaseError`, `CodebaseRootModule`, `CODEBASE_JOB_WORKER`, `CODEBASE_GEN_WRITE`, `codebaseRule` (lint rule metadata), `codebase-testing-rollback`, report schema `codebase-verify-report/1` | primitives, checks, CLI, tests | `JoistError`, `JoistRootModule`, `JOIST_JOB_WORKER`, `JOIST_GEN_WRITE`, `joistRule`, `joist-testing-rollback`, `joist-verify-report/1` |
| the brand word "Codebase" | README, package descriptions, comments, template README, reference app README | "Joistkit" |
| `codebasebank` (the folder name) and `~/codebase-kit` | `scripts/sync-wsl.sh` (hard-coded source), one e2e test | the script finds its own repository; default WSL copy `~/joistkit` |
| template version | `template.json`, check lists, pins | 7 (the template's files change) |

**Left as they are**: `specs/` and work-logs (history; one note added to the roadmap),
`benchmark/` (read-only), `.specify/` (Spec Kit; the constitution names "Codebase": a rename is
proposed, not applied), `.claude/`, `.agents/`, `.impeccable/` (tool folders), the two private
documents at the root (step 5), the word "codebases" in ordinary English, and the repository folder
name on this machine (`codebasebank`; renaming it is the owner's).

**How**: one scripted, ordered replacement over the text files above; file and folder renames
(tarballs renamed, then rebuilt by the release scripts, so nothing is deleted); then
`pnpm ds:release`, `pnpm primitives:release`, `pnpm template:lock`, re-vendor and relock the
reference app, regenerate the generated clients, and run typecheck, the unit suite (Windows) and
the end-to-end suite (WSL).

## Log

| Date | Event |
| --- | --- |
| 2026-12-12 | Owner answered 006's questions (1a, 2a, 3a: recorded in 006's work-log) and gave the release task. Rebrand plan written (above) |
| 2026-12-12 | **Step 1 applied**: a scripted replacement (20 ordered rules) over 286 text files, 2,068 replacements; renames of `bin/joist-check.mjs`, `0000_joist_runtime.sql` (three copies), `joist.checks.json` (template, app), `vendor/joistkit/` and the `joistkit-*.tgz` tarballs (template, app), the app's `.joist/` report folder (renamed, nothing deleted). By hand: `scripts/sync-wsl.sh` finds its own repository (no personal path) and records it in `.sync-source`; the shell-independence e2e test uses that full path as its needle instead of the personal folder name; template version 7 (`template.json`, both check lists, the `verify.e2e` pin); the roadmap's rename note. Then `pnpm install`, `pnpm ds:release`, `pnpm primitives:release` (tarballs `joistkit-*`, packed twice, identical), `pnpm template:lock`, re-vendor and `pnpm install` in the reference app, `pnpm gen:api`. Windows: toolkit typecheck 0, **unit 731 passed, 2 skipped (76 files), exit 0**; reference app check set exit 0, **149 passed**; no "codebase" left outside the excluded folders and the two private documents; none inside the seven tarballs. WSL suites: running |
| 2026-12-12 | **Step 2**: new root `README.md`; `docs/getting-started.md`, `concepts.md`, `cli.md`, `spec-driven-flow.md`, `faq.md`. Commands run (Windows, a scratch app in `reference/.docs-check/`): the bash alias and the PowerShell function (the first PowerShell line read `$PWD` at call time; fixed to capture the path once), `joist --help`, `joist new my-app --profile web-business`, `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (13 passed), `joist verify --help`: all exit 0. The Docker steps (`pnpm db:up`, `db:migrate`, `dev`, `joist verify`) run in WSL. `git clone https://github.com/joistkit/joistkit.git` cannot run yet (no repository; owner question) |
| 2026-12-12 | **Step 3**: `CONTRIBUTING.md` (setup, e2e, releases, the Spec Kit flow, code rules, commits and pull requests, good first issues from 006's follow-ups), `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1; enforcement contact left as a marked placeholder: owner question), `SECURITY.md` (GitHub private vulnerability reporting), `.github/ISSUE_TEMPLATE/bug_report.yml` and `feature_request.yml`, `.github/pull_request_template.md`, `.github/workflows/ci.yml` (Node 24, corepack, frozen install, typecheck, unit tests; not run: no repository), `LICENSE` (MIT, 2026 Omar Jemai). The old README's toolkit-development notes moved into `CONTRIBUTING.md` |
| 2026-12-12 | **Step 4**: `AGENTS.md` (build, test, rules, the Spec Kit flow, where to start, pull requests), `CLAUDE.md` (points to `AGENTS.md`), `.github/copilot-instructions.md`, `llms.txt` (index of the docs). Plain guidance for anyone's agent working in this repository; no hidden text |

| 2026-12-12 | **Step 5**: scan of every file outside `node_modules/` and of the seven tarballs; report in `privacy-scan.md` (proposal per file; nothing deleted). No keys, tokens, `.env` files, phone numbers or owner email. Personal paths in two tool caches, 005's prototypes and raw research, four lines of spec 002, and `benchmark/scripts/sync-kit.sh`; names of the owner's other local containers in spec work-logs. Found a likely blocker: the frozen Semgrep rules (three copies) carry the Semgrep Rules License v1.0, which does not allow distributing them. Root `.gitignore` rewritten: dependencies, build and test output, logs, `.env*`, run-time reports (`.joist/`), tool caches (`.impeccable/`), `.sync-source`, local agent settings; the owner-decision paths are listed commented out |
| 2026-12-12 | **Review (the one allowed)**: one read-only agent checked the new docs against the code. 8 findings, all fixed: bug form asked for `template.json` (apps do not have it); CONTRIBUTING's version bump missed `templateVersion` in `joist.checks.json`; the packages said `"license": "UNLICENSED"` while the project is MIT; spec-driven-flow overstated that every spec folder has a work-log and evidence; cli.md's exit 4 and the no-report-on-interrupt case; concepts' report rows (could not run, two-part rules) and isolation exemptions. Also added a note that Node.js 25+ needs `npm install -g corepack` |
| 2026-12-12 | **License fix**: the seven packages now declare `"license": "MIT"`; re-released (`ds:release`, `primitives:release`, both packed twice and identical; new hashes: ds-components `0919069d…`, ds-patterns `63bf7b56…`, ds-tokens `f0c24d5d…`, eslint-config-ds `49c03d14…`, checks `34c5fd5e…`, primitives `68f3a178…`, web-primitives `77d2201f…`), `template:lock`, re-vendored into the reference app. Windows: app check set exit 0 (149 passed); toolkit typecheck 0; unit 731 passed, 2 skipped |
| 2026-12-12 | **WSL run rb1** (synced before the license fix): typecheck 0; unit 733 passed; e2e 115 passed, 1 failed: `vendor-tamper.e2e` expected the vendored packages in the old path order (`vendor/codebase/` sorted before `vendor/design-system/`; `vendor/joistkit/` sorts after it). Same seven names; the expected list is now in the new sorted order, still an exact comparison. The tamper case itself passed for all seven tarballs. Final run rb2 started on the finished files |
| 2026-12-12 | **WSL run rb2** (final files): typecheck 0; **unit 733 passed**; **e2e 116 passed (21 files)**. Guide check in WSL (`docs/getting-started.md` steps 2-4): `joist new`, `pnpm install`, `pnpm db:up`, `pnpm db:migrate`, `pnpm dev` all exit 0; API `/api/health` 200, web 200, web proxy to health 200; then stopped, `compose down -v`, folder removed. `joist verify` is covered by the e2e suite. Left after the runs: only the owner's two pre-existing local containers (untouched); no project containers, volumes, networks or images; the Testcontainers reaper exited by itself. **Steps 1-5 done; step 6 report given to the owner** |
| 2026-12-12 | **Owner answers 1a-7a** recorded. Done: 2a, 4a (`.gitignore`); 3a (19 places in 16 spec files: the owner's other local containers and personal paths replaced by neutral words and `<repo>`; plus the intake's pointer to a private professional record); 5a (placeholder kept, pre-publish item below); 6a (no change); 7a (constitution 1.3.2, wording only, roadmap revision-log row); `benchmark/scripts/sync-kit.sh` (the default source is now the kit the script belongs to, or the one recorded in the copy at the last `in`; checked in WSL with throwaway folders in four cases; `scripts/` is outside the benchmark fingerprint). 1a: sizing note below; stopped to ask, as the owner asked |

## Note: the security rule set for a public repository (owner answer 1a)

**Problem.** The frozen rule file `config/semgrep-rules.yml` (template, reference app, benchmark;
1.7 MB each) is Semgrep registry content under the Semgrep Rules License v1.0, which does not allow
distributing it. The owner's answer: leave it out of the published repository (done in `.gitignore`;
the three files stay on disk) and give apps a rule set another way.

**What depends on the file today.** Spec 005 FR-014 (the template ships the benchmark's file byte
for byte, so rule-10 results stay comparable with the 002 baseline); the unit test
`template-versions.test.ts` (byte size and sha256); `joist new` copies it into every app; the
`security` check reads it offline; the e2e suites (seeded CI, verify, reference app CI) scan with it.
**On a public clone without the file, `pnpm test` fails (that unit test) and so would the CI
workflow; every new app's `security` check fails with "config/semgrep-rules.yml is missing".** The
local tree is unaffected because the files are still on disk.

**Option A: each app downloads the rules itself.** A template script (`pnpm security:rules`)
downloads the six registry packs that 002 froze (`p/javascript`, `p/typescript`, `p/react`,
`p/nodejs`, `p/owasp-top-ten`, `p/secrets`) and writes `config/semgrep-rules.yml` in the app, which
the app keeps (its own internal use, which the license allows). `joist new` stops copying the file;
the `security` check, when it is missing, says how to get it; the app's CI runs the script first.
Limit: the registry is not versioned, so the toolkit cannot pin one rule set for every app; each app
is pinned from its first download. Needed: the script, a `joist new` exclusion, the check message,
the app CI step, template version 8, the unit test that pins the bytes (rewritten to check that the
file is not shipped and the pack list is), the e2e suites supplied with rules (network, or the local
copy as a test fixture), spec 005 FR-014 amended, docs. **Estimate: 1 to 1.5 days.**

**Option B: an openly licensed rule set.** Not settled: the license of Opengrep's rule repository is
not confirmed, Semgrep's older rule license had the Commons Clause, and a hand-written MIT rule set
would cover far less than today's rules. Needs a license check by the owner, then the same
template and test work as A, and the benchmark comparison would no longer hold. **Estimate: 1.5 to
2 days plus the license decision.**

**Result: both are over half a day, so this is stopped for the owner (pick: A).** Until it is done,
the repository is not ready to publish: a clone would fail `pnpm test`.

## Option A, as built (owner answer 2026-12-12: "1a, Option A")

- **Download script**: `templates/web-business/scripts/security-rules.mjs` (`pnpm security:rules`).
  It fetches the six packs of `benchmark/scripts/snapshot-semgrep-rules.sh` from
  `https://semgrep.dev/c/<pack>`, merges them as the benchmark did (one rule per id, a later pack
  wins, sorted by id), and writes `config/semgrep-rules.yml` with the same header line, using the
  same `yaml` 2.9.1 (now a pinned devDependency of the template, the reference app and the toolkit
  root; it was already in the template's lockfile through Vite). `--if-missing` does nothing when
  the file exists.
- **In the generated app the file is kept, not ignored** (my call): the app keeps the rules it
  downloaded, so every run scans with the same rules (the license allows internal use). The app
  README and the FAQ say to list it in `.gitignore` if the app's repository is public. In the
  toolkit repository it stays in `.gitignore` (all three copies).
- **`joist new`**: `template.json` has `"leaveOut": ["config/semgrep-rules.yml"]`; the generator
  never copies a left-out file, even when it exists on disk. A malformed `leaveOut` is an invalid
  manifest. New unit test in `new.test.ts`.
- **`security` check** (`@joistkit/checks`, still 0.1.0, rebuilt): a missing file fails with
  "config/semgrep-rules.yml is missing: download the security scan's rule set with `pnpm
  security:rules` …"; the unit test now matches that whole hint.
- **App CI**: in step 0, before the checks, `scripts/ci.sh` downloads the rule set when the file is
  missing (after `pnpm install --frozen-lockfile`, because the download needs the `yaml` package and
  the install is only step 1 of the check list), and stops with a clear message if it cannot. With
  the file present it does nothing. The script loads `yaml` only when it downloads. The check list is unchanged, so
  `joist verify` never downloads; it reports the missing file through the check.
- **Template version 8** (`template.json`, both `joist.checks.json`); the reference app got the
  same script, CI step, package script and README text.
- **Test that pinned the bytes** (`template-versions.test.ts`), rewritten: `leaveOut` is exactly
  the rule file; a shell generated from the real template has no rule file even though the local
  copy is on disk, and has the script; the pack list is exactly the six packs, equal to the
  benchmark's freeze script; the file the script writes is the one the check reads; the package
  script, the `yaml` version (equal to the benchmark's) and the CI step's place before the checks are
  pinned. A second test pins the merge. These run on a clone without the rule file.
- **E2E**: `generate()` copies the local `templates/web-business/config/semgrep-rules.yml` into each
  app as a fixture (no network); without a local copy, the app's CI step 0 downloads it.
- **Spec 005 FR-014** amended with a dated owner-decision note. Docs: getting started (step 5),
  CLI reference, FAQ, CONTRIBUTING, both app READMEs.

## Log (continued)

| Date | Entry |
| --- | --- |
| 2026-12-12 | **rb3** (WSL, before Option A; cleaned specs and the `vendor-tamper` order fix): typecheck 0; unit 733 passed; **e2e 116 passed** |
| 2026-12-12 | **Windows, after Option A** (alone, no WSL run): reference app check set exit 0 (149 passed); toolkit typecheck 0 after one fix in the new test (an optional chain the compiler asked for); **unit 733 passed, 2 skipped (735; two new tests)** |
| 2026-12-12 | **Real download, once, in WSL** (public Semgrep registry, no account, no key): a fresh app from `joist new` has no rule file; its `security` check fails with the `pnpm security:rules` hint; `pnpm security:rules` wrote 598 rules (1,758,054 bytes; the same 597 `- id:` entries counted as in the frozen copy); `--if-missing` then does nothing; the `security` check passes (one new low-severity registry note, listed only). Folder removed |
| 2026-12-12 | **rb4** (WSL, Option A): 15 e2e files failed to load: `generate()` copied the fixture into `config/`, which a new app no longer has (the rule file was the template's only file there). Fixed: the helper creates the folder first (the download script already did). Rerun rb5 |
| 2026-12-12 | **rb5** (WSL, helper fixed): 112 passed, 4 failed. (1) CI step 0 ran the script before the check list's install step, and its top-level `import 'yaml'` failed even with the file present (3 `shell-ci` tests). Fixed: `ci.sh` acts only when the file is missing, installs first, then downloads; the script loads `yaml` only when it downloads. (2) `verify.e2e` pinned template version 7; now 8 (the bump the owner asked for). Verify itself passed |
| 2026-12-12 | **Windows, final files** (alone): reference app lint, duplication, silencing exit 0; typecheck 0; unit: the first run had two 5-second timeouts in unchanged tests (`app-runner` preflight, an ESLint plugin case; the first also timed out earlier under load); the rerun: **733 passed, 2 skipped (735)** |
| 2026-12-12 | **Download check on the final script** (WSL, the same public registry): `--if-missing` with the file present works before `pnpm install`; missing file → the check fails with the hint; `pnpm security:rules` wrote 598 rules; the check passes. Folder removed |
| 2026-12-12 | **Publish list** (all `.gitignore` files applied as git would): **1,037 files, 6,029,156 bytes (5.75 MiB)**; no `semgrep-rules.yml`; scan: 0 keys or tokens, 0 owner email, 0 local container or host names, 0 private files; one personal-path line left in `benchmark/TESTING.md:78` (not editable without the owner's OK). Name hits are the copyright line and invented test names; the email hits are test addresses and a lockfile line |
| 2026-12-12 | **rb6** (WSL, final code): typecheck 0; **e2e 116 passed (21 files)**; unit 734 passed, 1 failed: the new template test reads `benchmark/scripts/snapshot-semgrep-rules.sh` and `benchmark/package.json`, and the WSL mirror left out all of `benchmark/` (a public clone has them). Fixed in `scripts/sync-wsl.sh`: those two files are now copied (the rest of `benchmark/` is still left out); rerun: **WSL unit 735 passed**. The e2e suite was not rerun: only the sync's file list changed, which no e2e test reads |
| 2026-12-12 | **Cleanup**: no project containers, volumes or images left in WSL; the scratch apps are removed; only the owner's two pre-existing local containers remain (untouched). Nothing deleted in the repository; no git commands |
| 2026-12-13 | **Owner answers**: (1) the Code of Conduct contact is the owner's email address (approved for publication in that file only; `SECURITY.md` had no placeholder and is unchanged); the publish scan now treats that exact address in that file as approved, and as a finding anywhere else. (2a) `benchmark/TESTING.md` lines 78-79: `cd <repo>/benchmark` and `bash scripts/sync-kit.sh in`, with a comment that says how `KIT_SRC` now defaults. (3a) constitution 1.4.0 (MINOR): "a private toolkit" becomes "an open-source toolkit"; Sync Impact Report and roadmap revision-log row added. Not changed, proposed in the Sync Impact Report: "public packages, licensing" in Out of v1 (read as product features), and Principle I's AGENTS.md one-page, no-restated-rules clause, which the release's AGENTS.md "Rules" list does not meet |
| 2026-12-13 | **Final checks**: publish list **1,037 files, 6,033,225 bytes (5.75 MiB)**, no Semgrep rule file; scan: 0 personal paths (two hits are the word "OneDrive" in a research sentence, not a path), the approved address only in `CODE_OF_CONDUCT.md`, 0 keys, 0 container names, 0 private files. Windows typecheck 0; **unit 733 passed, 2 skipped (735)**, run alone. Stopped for the owner |
| 2026-12-13 | **Owner answers 1a, 2a.** (1a) `AGENTS.md` now meets Principle I: 62 lines; the "Rules" list is replaced by "The checks", which points to `joist verify` / `node scripts/checks.mjs` in an app, the toolkit's own test commands, `docs/concepts.md` (what each rule means, which check owns it), CONTRIBUTING and the constitution; setup, test commands, the Spec Kit flow, where to start and the pull request steps are kept. The two working rules that were only in `AGENTS.md` (`benchmark/` is frozen; specs and work-logs are history) moved to CONTRIBUTING's "Rules for code". `.github/copilot-instructions.md` trimmed the same way (pointers, no restated rules); `CLAUDE.md` and `llms.txt` wording updated to match; all their links checked. (2a) Recorded reading of the constitution's "Out of v1: … public packages, licensing": no npm publishing and no license-management features in v1. A public source repository under MIT is not covered by it. No constitution change |
| 2026-12-13 | **Final Windows run** (alone): typecheck 0; **unit 733 passed, 2 skipped (735)**. Publish list unchanged in count. **Stopped; the owner runs `git init` and the first commit.** No file is touched after this entry |
