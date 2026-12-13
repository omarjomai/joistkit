# Contract: the app's check list, its runner and its CI (template version 4)

## `codebase.checks.json`

One JSON file at the app root, read with the standard library by the app's runner and by
`codebase verify`. Fields are defined in `data-model.md`. Rules for every entry:

- `command` is an argument array. It is the same command for CI and for verify.
- A command exits non-zero exactly when the check fails. Where a tool cannot do that and write a
  full report in one run (dependency-cruiser, Semgrep), the entry calls a `codebase-check` program
  from the vendored check package, which does.
- `report.args` and `report.env` are added by verify only. They may add a machine-readable report
  file; they must not change the exit status. The text `{report}` in them is replaced by the path
  of that file (`.codebase/tmp/<id>.json`, written relative to the entry's folder).
- A lint rule of the check package states its rule number in its metadata (`docs.codebaseRule`);
  the lint entry asks ESLint for the `json-with-metadata` format, so verify reads the number from
  there. The design-system rules keep their label through the entry's `ruleMap` (`ds/` → 8).
- Every file a check or its report arguments write goes under `.codebase/` (for example jscpd's
  JSON report and the findings files). That folder is ignored by git and left out of the
  fingerprint; a file written anywhere else in the app would change the fingerprint and fail the
  run. Build output and test results stay where the root `.gitignore` already ignores them.
- Verify refuses a list (target error `INVALID_CHECK_LIST`) when: `schema` is unknown; ids repeat;
  a `needs` id is not an earlier entry; a named tool is not defined; or a rule 1 to 12 is covered
  by neither a check nor a `notBuilt` entry. Also (review of 2026-12-10) when an id is not made of
  lowercase letters, digits and `-` (it names a file under `.codebase/tmp/`); `cwd` is not a
  relative folder inside the app; an `env` value, a report's `args`, `env`, `defaultRule`, `file`,
  `message` or `ruleMap` field, or a tool's `title` or `install` is not text; a `ruleMap` message
  is not a regular expression; or `timeoutSeconds` is not a positive number.

## Entries of template version 4

| Step | id | Command (in the app) | Rules | Report format | Needs |
| --- | --- | --- | --- | --- | --- |
| 1 | `install` | `pnpm install --frozen-lockfile` | | exit (label `build`; file: `package.json`) | |
| 2 | `build-contracts` | `pnpm exec tsc -p tsconfig.json` in `packages/contracts` | | tsc (`build`) | install |
| 3 | `typecheck-api` | `pnpm exec tsc -p tsconfig.json` in `apps/api` | 3 | tsc (`typecheck`; "policy is missing" → rule 3) | build-contracts |
| 4 | `app-loads` | `pnpm exec codebase-check app-loads apps/api` | 3 | findings | typecheck-api |
| 5 | `generated-current` | `pnpm exec codebase-gen --check` in `apps/api` | 5 | exit (rule 5; file: the generated client) | app-loads |
| 6 | `typecheck-web` | `pnpm exec tsc -p tsconfig.json --noEmit` in `apps/web` | | tsc (`typecheck`) | build-contracts |
| 7 | `lint` | `pnpm exec eslint .` | 5, 6, 8 | eslint (rule from rule metadata; `ds/` → 8; others `lint`) | build-contracts |
| 8 | `boundaries` | `pnpm exec codebase-check boundaries` | 1, 5, 6, 7 | findings | install |
| 9 | `duplication` | `pnpm exec codebase-check duplication` | 9 | findings | install |
| 10 | `security` | `pnpm exec codebase-check security` | 10 | findings | install (tool: semgrep) |
| 11 | `silencing` | `pnpm exec codebase-check silencing` | | findings (`silencing`) | install |
| 12 | `unit-tests` | `pnpm exec vitest run` | | vitest (`tests`) | build-contracts |
| 13 | `image` | `docker compose build` | | exit (`build`; file: `Dockerfile`) | (tool: docker) |
| 14 | `up` | `docker compose up -d` | | exit (`e2e`; file: `compose.yaml`) | image |
| 15 | `healthy` | `bash scripts/wait-healthy.sh` | | exit (`e2e`; file: `compose.yaml`) | up |
| 16 | `e2e` | `pnpm exec playwright test` | | playwright (`e2e`) | healthy |
| 17 | `down` | `docker compose down -v --remove-orphans` | | exit | always |

Entries 13 to 17 set `COMPOSE_PROJECT_NAME` to `<app>-ci` and `APP_PORT` to `3100` in their `env`,
so they run while the developer's app is up (on 3000) and never touch it. They also set
`COMPOSE_FILE` to `compose.yaml` and `E2E_BASE_URL` to `http://localhost:3100`, so a developer's
shell that sets either (for `pnpm dev`, say) cannot point the containers or the end-to-end tests
at another app (review of 2026-12-10). The app's name is a
literal in the generated file: the template writes the token `__APP_NAME__-ci`, and
`codebase.checks.json` is in the `substitute` list of the template's `template.json`, so
`codebase new` replaces it. The runner and verify read the same value; neither computes it.

An entry's `env` wins over a value the caller set. The port is fixed on purpose: a developer's
shell that sets `APP_PORT` for the app must not move CI onto the app's port (owner answer,
2026-12-09). Known limit: one CI or verify run per machine at a time (one project name per app,
one port for all apps). When port 3100 is taken, the `up` entry fails; Docker's message names the
port, and the entry's own message (used in the verify report) says that CI and verify need port
3100 free.

An `exit`-format entry names a fixed `file` in its `report`; its finding is that file, line 1, with
the entry's message.

`notBuilt`: rule 2 (011), rule 3 graph half (011), rule 4 (005b), rule 11 (005b), rule 12 (010),
locations (005b). While 005 is being built, the template's list also holds entries with spec `005`
for the rules whose check is not added yet, and each entry names only the rules it really checks
(research D20); the released version 4 has none of them, and a test pins that.

Root scripts `typecheck`, `lint` and `test` stay and become aliases that run their entries through
the runner, so each command exists once: `typecheck` runs build-contracts, typecheck-api,
app-loads, generated-current and typecheck-web; `lint` runs lint; `test` runs unit-tests.

## `scripts/checks.mjs` (the app's runner, standard library only)

- `node scripts/checks.mjs`: finish the preflight from `tools` (each failure names the tool, the
  required version and the install hint), run the entries in order with inherited output, print
  `== CI step <n>: <title> [<id>]` before each, stop at the first non-zero exit, then run every
  `always` entry (also after a failed preflight). Last line: `CI passed: steps 0–17.` or
  `CI failed at <id> (exit <code>).` On Ctrl-C or a termination signal the running command stops
  (the terminal signals it), no further entry starts, the `always` entries still run, and the last
  line is `CI interrupted at <id>.` with exit status 130 (review of 2026-12-10).
- `node scripts/checks.mjs <id>...`: run only these entries, in list order (used by the
  root-script aliases and by the toolkit's seeded tests). The preflight checks only the tools
  these entries name, so `pnpm lint` needs neither Docker nor Semgrep. `needs` are not added: the
  caller lists every entry it wants. An `always` entry runs only when it is listed, so a failing
  `pnpm test` never calls the container clean-up. Step numbers stay those of the full list.
- `node scripts/checks.mjs --list`: print each id, folder and command; run nothing.

## `scripts/ci.sh` and the hosted workflow

`bash scripts/ci.sh` is step 0: it checks with bash alone that Node 24 exists, then hands over to
`node scripts/checks.mjs`. The hosted workflow keeps `run: bash scripts/ci.sh` and gains one step
before it that installs Semgrep at the version in `tools.semgrep.requires`.

## Check programs (`codebase-check <name>`, from `@codebase/checks`)

Each prints readable lines, exits 0 when clean and non-zero when it fails or cannot run, and, when
given `--report <file>`, writes the common findings file
`{ "findings": [{ "rule", "code", "file", "line", "column"?, "message", "failing" }], "error"? }`.

| Program | What it does |
| --- | --- |
| `boundaries` | runs dependency-cruiser on app source and tests with `.dependency-cruiser.cjs`; rule number from the rule name; line looked up from the import specifier; 0 modules read or TypeScript unavailable is an error, not a pass |
| `duplication` | runs jscpd with `.jscpd.json`; a clone is a rule 9 finding naming both places; anything but "clean" or "clones" is an error |
| `security` | runs Semgrep offline with `config/semgrep-rules.yml` and the root `.semgrepignore`, ignore comments disabled; highest-severity results are rule 10 findings, lower ones are listed as not failing; a missing tool, wrong version or scan error is an error |
| `silencing` | searches every scanned file for duplication-ignore markers and security-scan ignore comments, and for scan-ignore files and lint config files (`eslint.config.*`) below the root; each is a `silencing` finding. It skips installs, build output, reports and the lockfile at any depth, but the vendored packages only in the root `vendor/` folder (review of 2026-12-10) |
| `app-loads` | loads the built app; "a policy is required" is a rule 3 finding at the operation's file |

## Lint configuration

The app's `eslint.config.js` spreads the check package's recommended configs last and sets
`noInlineConfig`. The plugin's rules have their own ids (`arch/*`), so they cannot replace the
design-system rules; a unit test fails if any of the plugin's configs sets a core rule. Exceptions
are config blocks in this file with a reason; tests under test folders are exempt from the request,
route, page-type and page-content rules, tests beside source are not.

## 003 contract changes (owner-approved, 2026-12-09)

- `shell-layout.md`, CI steps: step 0 is the preflight; steps 1 to N are the entries of
  `codebase.checks.json` in order; `always` entries run even after a failure. Files the shell
  guarantees gain the check list, the runner, `scripts/wait-healthy.sh`, the three config files and
  the rules file; `.codebase/` is ignored. Root scripts: the three aliases.
- `cli-new.md`: the "starts no process" behaviour is stated for `codebase new`.
- `shell-ci.e2e.test.ts`: the step pattern accepts two digits; expected sequences follow one rule
  (0, the entries up to the failing one, then the `always` entries): green `[0..17]`, failing unit
  test `[0..12, 17]`, missing Docker `[0, 17]`; the ids in the step headers equal a literal list in
  the test and the ids in the app's list; the container and volume filters read the compose
  project `<app>-ci`, the image filter reads `<app>-ci-app`, and the test's own cleanup calls act
  on that project; the test no longer passes its own port to CI.
