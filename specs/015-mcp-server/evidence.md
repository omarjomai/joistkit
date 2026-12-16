# Evidence: MCP Server Wrapping the `joist` CLI (015)

Every task is done only when its own check passed. Each entry gives the command, where it ran and
the result. Machine: Windows 11, Node.js 24.21.0, pnpm 12.8.1, repository inside a OneDrive-synced
folder (see research R10). Paths below are relative to the repository root.

## T001 – Baseline before any change (2026-12-15)

- `pnpm typecheck` → exit 0.
- `pnpm test` → exit 1: 76 files, 735 tests: 722 passed, 8 skipped, 5 failed, plus 1 failed suite.
  These fail on the unchanged `main` checkout on this machine and are not caused by 015:
  - `packages/cli/tests/determinism.test.ts` (suite fails in its setup: `joist new` exit 1)
  - `packages/cli/tests/invalid-input.test.ts` › a non-empty target: exit 4, TARGET_NOT_EMPTY
    (got `[1, 'INTERNAL']`)
  - `packages/cli/tests/invalid-input.test.ts` › a valid request completes with stdin closed (got
    `[1, false]`)
  - `packages/cli/tests/template-versions.test.ts` › does not ship the security rule set
    ("template.json lists README.md, which the template does not have")
  - `packages/primitives/tests/unit/no-any.test.ts` › finds no `any` type (expected 8 > 10)
  - `packages/web-primitives/tests/unit/lint.test.ts` › checks the new sources (expected 18 > 20)
- Cause of the CLI ones, checked: the template files are OneDrive cloud reparse points;
  `readdir(..., { withFileTypes: true })` reports them as symbolic links (a one-line Node check
  listed every template file as `isSymbolicLink() === true`), so `joist new` lists no `README.md`
  and stops with `INTERNAL`. The two package ones (file counts below their minimum) are inferred to
  have the same cause; not checked.

## T002–T003 – Package and registration

- `packages/mcp/package.json` (private, no dependencies) and `tsconfig.json` created; `packages/mcp`
  added to `pnpm-workspace.yaml`, a `mcp` project to `vitest.config.ts`, `packages/mcp/src` and
  `tests` to the root `tsconfig.json`.
- `pnpm install` → "Already up to date"; `pnpm install --frozen-lockfile` → "Lockfile is up to
  date". `pnpm-lock.yaml` is unchanged (pnpm records no importer for a package without
  dependencies), so the plan's expected empty importer was not needed.

## T010 – Phase 2 tests fail first

- `pnpm vitest run --project mcp` → 3 files fail to load: "Cannot find module '../src/cli.ts'",
  "'../src/server.ts'", "'../src/roots.ts'"; `schema-check.test.ts` (the test helper's own test)
  passes, as it tests code in `tests/`.

## T014 – Phase 2 code

- `pnpm typecheck` → exit 0 (after fixing nullable stream types in `cli.ts`).
- `pnpm vitest run --project mcp` → 39 passed, 2 failed. The two failures are in
  `roots.test.ts` › "roots from the client": they call `read_report`, which US2 builds (still the
  "not built yet" stub, so `INTERNAL`). Expected; they turn green with T023.
- Test fixes made while going green, none weakening a check: one wrong expectation in my own roots
  test (a not-yet-existing folder inside the first root is inside), the fake CLI now closes its IPC
  channel after answering (a listened-to channel kept it alive: 60 s timeout), and a type
  annotation in `schema-check.test.ts`.

## T017 – User Story 1 tests fail first

- `pnpm vitest run packages/mcp/tests/verify.test.ts packages/cli/tests/interrupt.test.ts` → 10
  failed, 2 passed. `verify` returned the "not built yet" stub (`INTERNAL`); the two CLI interrupt
  cases timed out at 60 s (the CLI ignored the channel). The 2 passing cases: "a run with a channel
  and no message ends normally" (a guard that must hold before and after), and the FR-023 case "two
  runs equal outside run", which passed vacuously because both stub answers were the same error; it
  is meaningful only once `verify` runs (T020).

## T020 – User Story 1 code

- `pnpm vitest run packages/mcp/tests/verify.test.ts packages/cli/tests/interrupt.test.ts` → 12
  passed (Windows). Covers SC-002 (structured result equals the report file), SC-003 (real report
  fits the output schema), SC-004 (outside app: no mark, no `.joist`), SC-005 on Windows (cancel and
  end of input: no response, no report, cleanup entry ran, stub's child process gone), FR-016
  progress, FR-018 `BUSY`, FR-023 two runs equal outside `run`.
- `pnpm typecheck` → exit 0.
- `pnpm test` → 82 files, 788 tests: 773 passed, 8 skipped, 7 failed. The 5 baseline failures of
  T001 (unchanged) and the 2 `roots.test.ts` cases waiting for US2.

## T022 – User Story 2 tests fail first

- `pnpm vitest run packages/mcp/tests/report.test.ts packages/mcp/tests/roots.test.ts` → 9
  failed, 7 passed. `read_report` was the "not built yet" stub and no resource was listed. One
  `report.test.ts` case passed vacuously before the code: "refuses any other address with -32002"
  (with no resources, every address is refused); it is meaningful only next to the listing case.

## T024 – User Story 2 code

- Same command → 16 passed (`report.test.ts` 8, `roots.test.ts` 8, including the two "roots from
  the client" cases left red in T014). The real CLI's report on a stub app fits the `read_report`
  output schema.
- `pnpm typecheck` → exit 0.

## T027 – User Story 3 tests fail first

- `pnpm vitest run packages/mcp/tests/profiles.test.ts packages/cli/tests/profiles.test.ts` → 6
  failed, 1 passed. The CLI had no `profiles` command (`USAGE`); `list_profiles` was the stub. The
  passing case is `INVALID_ARGUMENTS` for an unknown argument, already enforced by the server's
  argument check from Phase 2 (T013).
- T025 dropped one clause of its task text ("loads no module beyond those `new` loads"): the
  existing `determinism.test.ts`, which owns that list, cannot run on this machine (baseline), and
  `profiles` adds no import to `main.ts`, so the list is unchanged by construction.

## T030 – User Story 3 code

- Same command plus `packages/cli/tests/args.test.ts` and `invalid-input.test.ts` → 32 passed, 2
  failed; the 2 are the baseline `invalid-input.test.ts` failures of T001 (unchanged).
- `pnpm typecheck` → exit 0.

## T032 – User Story 4 tests fail first

- `pnpm vitest run packages/mcp/tests/new.test.ts` → 6 failed, 1 passed (the `INVALID_ARGUMENTS`
  case, enforced since T013).

## T034 – User Story 4 code

- Same command → 7 passed. The valid `new` runs the real CLI from a temporary copy of
  `packages/cli` and `templates/web-business` (research R10); the copy took 77 ms in a spike.
- `pnpm typecheck` → exit 0.

## T035 – stdio test (User Story 5)

- `pnpm vitest run packages/mcp/tests/stdio.test.ts` → 2 passed on its first run, because
  `main.ts` already existed (written in T013, before this test). To show the test can fail, a
  mutation check: `main.ts` changed to set exit status 3 at end of input and to not print the usage
  for `--help` → both tests failed; `main.ts` restored byte for byte (`git diff --no-index` empty)
  → both pass.

## T036 – Full run on Windows (SC-005 Windows evidence; owner answer Q6)

- `pnpm typecheck` → exit 0.
- `pnpm test` → 87 files, 812 tests: 799 passed, 8 skipped, 5 failed. The 5 failures (and the
  failed `determinism.test.ts` suite) are exactly the T001 baseline. 77 tests were added by 015
  (812 − 735), all passing: the `mcp` project 69 tests in 9 files (`pnpm vitest run --project mcp`
  → 9 files, 69 passed), the CLI's `interrupt.test.ts` 3 and `profiles.test.ts` 5.
- Cancellation on Windows (SC-005): `verify.test.ts` cancel and end-of-input cases and
  `interrupt.test.ts` pass: no report, cleanup entry ran, the stub's child process is gone.
- Linux: CI runs the same `pnpm test` (owner answer Q6); not run in this session.

## T039 – Durations (SC-009; owner answer Q4)

Measured on this machine (Windows 11, Node.js 24.21.0) with a scratch script that starts
`node packages/mcp/src/main.ts --allow-writes` over real standard input and output in a stub app
with two passing checks, then calls each tool 5 times:

| Step | Runs | Median | Min | Max |
| --- | --- | --- | --- | --- |
| start + `initialize` | 1 | 76 ms | – | – |
| `verify` (stub app, 2 checks) | 5 | 264 ms | 258 ms | 273 ms |
| `read_report` | 5 | 2 ms | 2 ms | 2 ms |
| `list_profiles` | 5 | 84 ms | 74 ms | 105 ms |

These are stub numbers only: a real app's `verify` (Docker, Semgrep) is not measured here (OWNER
task T042), and no claim of speed is made from them.

## T040 – No dependency added (SC-006)

- `git diff --stat` → only `docs/cli.md`, `packages/cli/src/main.ts`, `pnpm-workspace.yaml`,
  `tsconfig.json`, `vitest.config.ts` changed; `packages/mcp/package.json` is new and has no
  `dependencies` or `devDependencies`; no other `package.json` and not `pnpm-lock.yaml` changed.
- A search of the new and changed files for personal names, e-mail addresses and local paths found
  none.

## Final review fixes (after T040)

- **A hole found in review, fixed test-first (FR-014, SC-004)**: `read_report` and the resources
  checked the app folder's real path but then read `.joist/verify-report.*` without resolving
  them, so a repository whose `.joist` is a link to an outside folder could have an outside report
  returned, even in the read-only mode. New case in `report.test.ts` ("report files that are
  links": `.joist` as a junction to an outside app's report folder) → failed first
  (`pnpm vitest run packages/mcp/tests/report.test.ts` → 1 failed: the outside report was
  returned). Fix: both report files are resolved by real path and checked against the roots before
  being read or listed. Same command → passed.
- **SC-001 `USAGE` through a tool**: new case in `new.test.ts` (name `-acme`, which the CLI reads as
  an option) → `USAGE` passed through. It passed on first run (pass-through already worked); it
  closes a coverage gap rather than driving new code.
- `pnpm vitest run --project mcp` → 9 files, 71 passed.
- `pnpm typecheck` → exit 0.
- `pnpm test` → 87 files, 814 tests: 801 passed, 8 skipped, 5 failed: exactly the T001 baseline.
  79 tests added by 015 (814 − 735): `mcp` 71, CLI `interrupt.test.ts` 3, `profiles.test.ts` 5.

## Which test runs were full

`pnpm test` (the whole suite) ran at T001 (baseline), T020 (after US1), T036 (after all stories)
and after the final review fixes above. The phase checks T014, T024, T030 and T034 ran
`pnpm typecheck` and the phase's own test files only, as recorded in each entry.

## Not proven here

- Linux: CI has not run (nothing is committed). OWNER task T045.
- The CLI tests that cannot run on this machine (`determinism.test.ts`, two `invalid-input.test.ts`
  cases, `template-versions.test.ts`) were not run against the changed `packages/cli/src/main.ts`.
  OWNER task T045.
- macOS (T037), real clients (T041), a real-app `verify` and its cancel (T042).
- A temporary stub app made for the duration measurement was left in the system's temporary
  folder (a folder named `jk-measure-…`); the session's safety check blocked its automatic removal.
