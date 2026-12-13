# Contract: `codebase verify` in the toolkit repository

## Command

**At the toolkit root:** `node packages/cli/src/main.ts verify [--json]`. This is the same command
as for apps. Verify detects the target from `codebase.checks.json` in the folder it runs in:
- `kind: "app"` is an app;
- `kind: "toolkit"` is the toolkit;
- a missing file is a target error (exit 4), as in 005.

**Evidence run:** `bash scripts/verify-wsl.sh [--json]`, run in WSL (research E10). It does the
following, in order:
1. Loads Node 24 (nvm), `~/.local/bin` and the Playwright library path.
2. Runs `scripts/sync-wsl.sh`, which now excludes `/.codebase/` and `/.impeccable/`.
3. Runs verify in `~/codebase-kit`.
4. Runs the sync again with `--dry-run --itemize-changes`. A listed change prints
   `the Windows tree changed during the run` and makes the wrapper exit non-zero.
5. Copies `.codebase/verify-report.json` and `.md` to the Windows tree's `.codebase/`.
6. Exits with verify's status, or non-zero when step 4 found a change.

If the size checkpoint takes cut 2, the wrapper is not written: the same steps are run by hand in
WSL and written in `evidence.md`. `scripts/sync-wsl.sh` still gains the two excludes.

**On Windows:** the command runs, but `security` and `e2e` report "could not run". It is a quick
pre-check, never evidence.

## The toolkit list

```json
{
  "schema": 1,
  "kind": "toolkit",
  "profile": "web-business",
  "tools": { "node": …, "pnpm": …, "semgrep": { "requires": "1.180.0", … }, "docker": … },
  "checks": [ "typecheck", "ds-lint", "duplication", "security", "unit-tests", "e2e" ],
  "notBuilt": [ { "rule": "2", "spec": "011" }, { "rule": "3", "part": "graph half", "spec": "011" }, { "rule": "4", "part": "isolation test", "spec": "006" }, { "rule": "12", "spec": "010" } ],
  "ruleInfo": { "3": { "part": "type level" }, "4": { "part": "static guard" } }
}
```

Rule 4 is split as in an app's list (research E16): the toolkit's `[rule 4]` tests prove the static
guard only, so the isolation test (spec 006) is listed as not built yet, as rule 3's graph half is.

The commands and rules of each check are in research E8. Two settings apply to all of them:
- **No `needs`:** every check runs even when an earlier one fails.
- **Timeout of `e2e`:** 2,700 s.

The `e2e` entry adds two settings:
- `"rules": ["1", "3", "4", "5", "6", "7", "8", "9", "10", "11", "locations"]`
- `"report": { "coverage": true }`: seeded coverage on. The tag format is fixed in verify (below);
  the list does not configure it.

## New files at the toolkit root

**`eslint.config.js`:**
- The global ignores (`**/node_modules/**`, `**/dist/**`, `templates/**`, `benchmark/**`,
  `specs/**`).
- `noInlineConfig`.
- The typescript-eslint parser for scripts.
- `ds.scoped(...)` for `packages/design-system/components/src`,
  `packages/design-system/patterns/src`, `packages/design-system/tokens`,
  `packages/web-primitives/src` and `packages/web-primitives/tests/fixture`.
- `ds.tokenFiles(['packages/design-system/tokens/tokens.css'])`.
- An `arch/no-silencing` block for the same five folders, on script files and on `.css` (the
  style-sheet branch, research E5), so a disable comment in toolkit design-system code fails as it
  does in an app. It imports the plugin from the workspace source (`packages/checks/eslint`). The
  root `eslint.config.js` is not in the `ds-lint` paths, so the branch for exceptions written by
  hand (research E3) does not run on it; the toolkit's only exception is `ds.tokenFiles(...)`.
- The config imports the workspace source of the design-system lint, not a vendored file.

**`.jscpd.json`:**
- The template's values: 50 tokens, 5 lines, the same formats, `exitCode` 3 and output under
  `.codebase/`.
- The ignore list: `**/node_modules/**`, `**/dist/**`, `**/coverage/**`, `**/playwright-report/**`,
  `**/test-results/**`, `**/generated/**`, `templates/web-business/apps/api/drizzle/**`,
  `benchmark/**`, `specs/**`, `.codebase/**`, `.claude/**`, `.agents/**`, `.specify/**`,
  `.impeccable/**`, `**/*.tgz`.

**`.semgrepignore`:** `node_modules/`, `dist/`, `test-results/`, `playwright-report/`,
`.codebase/`, `benchmark/`, `specs/`, `templates/web-business/config/semgrep-rules.yml`, `*.tgz`,
`pnpm-lock.yaml`, `.impeccable/`, `.claude/`, `.agents/`, `.specify/`.

**Reference apps** (cross-spec note from spec 006): `reference/` holds reference app #1 once spec
006 creates it; the app is checked by its own list and its own verify. Whichever of 005b and 006
lands second adds `reference/**` (`reference/` in `.semgrepignore`) to the three ignore lists above
(006's T019 does it when these files exist).

**Other files:**
- `codebase.checks.json`: the list above.
- `package.json`: jscpd 5.4.3 and `@electric-sql/pglite` 0.4.6 as devDependencies.
- `.gitignore`: gains `.codebase/`.

## Report rows of the toolkit

| Row | Result comes from |
| --- | --- |
| 1, 3 (type level), 4 (static guard), 5, 6, 7, 11, locations | `e2e`, by the tests tagged for the label only, under the one row rule of data-model.md ("Report rows", "The row rule"). An untagged failing test fails the `e2e` check and the overall result, not these rows. A `suite-failed` finding (a test file that failed to load) makes every one of these rows "could not run" unless it failed. |
| 8 | `ds-lint` and the tagged tests: the worse of the two |
| 9 | `duplication` and the tagged tests: the worse of the two |
| 10 | `security` and the tagged tests: the worse of the two |
| 2, 3 (graph half), 4 (isolation test), 12 | not built yet (011, 011, 006, 010) |

For rows 8, 9 and 10, a `suite-failed` finding in `e2e` makes the row "could not run" unless the
direct check failed.

## Tags in test titles

- A seeded end-to-end test carries `[rule N]` or `[locations]` in its title, for example
  `r4-raw-read [rule 4]: a raw read of a tenant table`. This format is fixed in verify: `[rule N]`
  means rule N, and `[<label>]` means a non-numbered label that the entry's `rules` names. Other
  bracketed text is ignored.
- One test may carry one tag only. The tag names a row label the case asserts a finding (or a pass)
  for. A case whose only finding is `silencing` carries no tag, because `silencing` has no row;
  `s-css-disable` carries `[rule 8]` (`contracts/seeded-violations.md`).
- The tests of 005 gain their tags in 005b. A test file that holds seeded cases for a rule must tag
  at least one case for it. A unit test in `packages/cli/tests` reads the toolkit list and the
  seeded test files and fails if a label in the e2e entry's `rules` has no tagged test.

## Carrying the report (FR-013)

A toolkit change pastes the Markdown summary into its spec's `evidence.md`. The summary is
everything above `## Run details`, plus the date line from the run details.

## Exit status

As for apps:

| Status | Meaning |
| --- | --- |
| 0 | passed |
| 5 | failed or could not run |
| 4 | target error |
