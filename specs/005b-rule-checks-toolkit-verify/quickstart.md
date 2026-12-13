# Quickstart: checking 005b

**Prerequisites:**
- The environments of 003 to 005.
- Unit tests run on Windows.
- End-to-end tests and the toolkit's evidence run happen in WSL: `bash scripts/sync-wsl.sh`, Node 24
  through nvm, Semgrep 1.180.0 in `~/.local/bin`, and `LD_LIBRARY_PATH` set for Playwright, as in
  005's work-log.

## 1. Unit tests (Windows and WSL)

```powershell
pnpm typecheck
```

```powershell
pnpm test
```

**Expected:** every test passes. The new suites are:
- `arch/tenant-access`: 56 cases;
- `arch/primitive-location`: 132 cases;
- style-sheet silencing;
- the exception helper, and an exception written by hand that fails;
- the design-system plugin: 107 cases;
- the constraints program on PGlite fixtures, including the missing and the stale build, and a
  build that is not stale right after `pnpm gen:api`;
- the toolkit list kind, and a version 4 list that stays valid;
- seeded coverage, including a test file that failed to load;
- checked-label rows, and rows of rules that were never checked;
- the version 4 design-system labelling.

The design-system sources, the template and the 004b fixture pages lint with 0 findings. The only
exceptions are `tokens.css` (`tokenFiles`) and `i18n.ts` (SC-004).

## 2. A fresh app (WSL)

```bash
mkdir -p ~/t005b && cd ~/t005b
node ~/codebase-kit/packages/cli/src/main.ts new acme-v5 --profile web-business && cd acme-v5
pnpm install --frozen-lockfile
pnpm typecheck                        # builds the contracts and the API (rule 11 reads the build)
node scripts/checks.mjs constraints   # rule 11: passes in 10 s or less
node ~/codebase-kit/packages/cli/src/main.ts verify
```

**Expected:**
- `constraints` passes. Run before `pnpm typecheck`, it exits 2, "could not run", because the API
  is not built; it never passes without a current build. Stale means: the newest `.ts` file under
  `<api-folder>/src`, excluding `<api-folder>/src/generated/**`, is newer than the newest `.js` file
  under `<api-folder>/dist`. So it also passes right after `pnpm gen:api`.
- Verify exits 0 (SC-002).
- The report shows 10 rule rows checked (1, 3 type level, 4 static guard, 5 to 11) plus `locations`.
- The report shows 4 not built yet: 2 (011), 3 graph half (011), 4 isolation test (006), 12 (010).
- The rule 4 (static guard) and rule 8 rows carry their limit notes.

## 3. Seeded violations (WSL)

```bash
pnpm exec vitest run --config vitest.e2e.config.ts packages/cli/tests/seeded-rule4.e2e.test.ts packages/cli/tests/seeded-rule8.e2e.test.ts packages/cli/tests/seeded-rule11.e2e.test.ts packages/cli/tests/seeded-locations.e2e.test.ts
```

**Expected:** each case of `contracts/seeded-violations.md` fails its check with the right label,
then passes once the seed is removed (SC-001). The rule 11 cases build the API before the check, so
they fail with exit 1 (a rule 11 finding), not exit 2.

## 4. Rule 11 on Windows

In a generated app on Windows:

```powershell
pnpm install --frozen-lockfile
```

```powershell
pnpm typecheck
```

```powershell
pnpm exec codebase-check constraints apps/api
```

**Expected:** the same result as in WSL (SC-003).

## 5. Toolkit verify (the evidence run, WSL)

```bash
bash scripts/verify-wsl.sh
```

**Expected:**
- Exit 0 (SC-005).
- `.codebase/verify-report.md` in the Windows tree lists the six checks with commands and exit
  statuses.
- Rows 1, 3 (type level), 4 (static guard), 5 to 7, 11 and `locations` are passed through tagged
  tests.
- Rows 8, 9 and 10 are passed by both of their sources.
- Rows 2, 3 (graph half), 4 (isolation test) and 12 are not built yet (011, 011, 006, 010).
- The run date is in the run details.
- The Markdown summary is pasted into `evidence.md` (FR-013).

**If the size checkpoint took cut 2** there is no wrapper. Run its steps by hand in WSL:
`bash scripts/sync-wsl.sh`; `node packages/cli/src/main.ts verify` in `~/codebase-kit` (with Node 24,
`~/.local/bin` and the Playwright library path set); the sync again with `--dry-run
--itemize-changes`, which must list no change; then copy `.codebase/verify-report.json` and `.md`
back. Record each command in `evidence.md`.

**Negative run** (not done if the checkpoint took cut 2): plant the three toolkit seeds in a scratch
copy (`contracts/seeded-violations.md`) and run verify there. **Expected:** exit 5, naming the
failing test, the clone and the high-severity finding.

## 6. Ctrl-C on Windows

The Windows-only runner test (task T049) passes, or `evidence.md` records why Windows could not be
driven that way, with the commands tried (owner answer OQ2 a).

## 7. Whole suite on template version 5

```bash
pnpm exec vitest run --config vitest.e2e.config.ts
```

**Expected:** every suite of 003, 004, 004b, 005 and 005b passes (SC-007).
