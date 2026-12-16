# Tasks: MCP Server Wrapping the `joist` CLI (015)

**Input**: `specs/015-mcp-server/` (spec.md, plan.md, research.md, data-model.md, contracts/,
quickstart.md)

**Tests**: required (owner request: test-first). In every story the test tasks come before the
implementation tasks; each test is run and seen failing before its code is written, and the
failure is recorded in `evidence.md`.

**Gate**: started before G4 by owner decision 2026-12-15 (spec, "Gate Exception").

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story (US1–US5)
- **OWNER**: only the project owner does this task. An agent must not do or simulate it.
- A task is done only when its own check passed and the command and result are in `evidence.md`.

## Phase 1: Setup

- [X] T001 Record the baseline: run `pnpm typecheck` and `pnpm test` on the unchanged checkout and
  write both commands and results (with the failing test names) in
  `specs/015-mcp-server/evidence.md`.
- [X] T002 Create `packages/mcp/package.json` (private, `"type": "module"`, no dependencies,
  `engines.node >=24`) and `packages/mcp/tsconfig.json` (as `packages/cli/tsconfig.json`).
- [X] T003 Register the package: add `packages/mcp` to `pnpm-workspace.yaml`; run `pnpm install`
  once (it found the lockfile up to date: no importer is recorded for a package without
  dependencies, evidence T002–T003); add a
  `mcp` project (`packages/mcp/tests/**/*.test.ts`, node environment) to `vitest.config.ts`; add
  `packages/mcp/src` and `packages/mcp/tests` to the root `tsconfig.json`.

## Phase 2: Foundational (blocks every story)

Tests first:

- [X] T004 [P] Write the test MCP client `packages/mcp/tests/client.ts`: speaks JSON-RPC lines over
  a pair of streams (in process) or a child process's standard input and output; sends requests,
  notifications and cancels; collects notifications; answers `roots/list` with the roots it was
  given (or no roots capability).
- [X] T005 [P] Write `packages/mcp/tests/schema-check.ts` (the JSON Schema subset of research R9:
  `type`, `properties`, `required`, `items`, `enum`, `const`, `additionalProperties: false`,
  `oneOf`) and its own test `packages/mcp/tests/schema-check.test.ts`.
- [X] T006 [P] Write `packages/mcp/tests/fake-cli.mjs`: prints the JSON line and exits with the
  status named in its environment, prints progress lines to standard error on request, and can wait
  for `"interrupt"` on its IPC channel (records that it got it).
- [X] T007 Write `packages/mcp/tests/protocol.test.ts` (contracts/mcp-protocol.md): `initialize`
  result and version negotiation (`2025-11-25`, `2025-06-18`, other); request before `initialize`
  → `-32600`; parse error → `-32700`; batch → `-32600`; unknown method → `-32601`; `ping`;
  `tools/list` in the default mode has exactly `list_profiles` and `read_report`, with
  `--allow-writes` also `verify` and `new`, each with input and output schemas and the annotations of
  contracts/tools.md; calling an unlisted tool → `-32602`; `server/discover` (a `2026-07-28` client's
  probe) → `-32601`, so such clients fall back to `initialize`; nothing but JSON lines on the output.
- [X] T008 [P] Write `packages/mcp/tests/roots.test.ts`: roots from `roots/list` (file URIs only),
  the start folder without the capability or with an empty list, `notifications/roots/list_changed`
  asks again, a tool call waits for a pending `roots/list`; `resolveInside()` accepts the root and its
  sub-folders, refuses `..`, a sibling with the same prefix, and a symbolic link (or junction on
  Windows) pointing outside; case-insensitive on Windows. (Its "roots from the client" cases call
  `read_report`, so they turn green with T023, not T014.)
- [X] T009 [P] Write `packages/mcp/tests/cli-runner.test.ts` with the fake CLI: one JSON line →
  `{ exitCode, json }`; two lines, no line, or non-JSON → `INTERNAL` naming the exit status and first
  line; every CLI error code (`USAGE`, `MISSING_PROFILE`, `INVALID_APP_NAME` with `rule`,
  `UNKNOWN_PROFILE`, `TARGET_NOT_EMPTY`, `TARGET_NOT_WRITABLE`, `NOT_A_TARGET`, `TEMPLATE_TOO_OLD`,
  `INVALID_CHECK_LIST`, `INTERRUPTED`, `INTERNAL`) becomes a tool result with `isError: true` and the
  document unchanged (SC-001); progress lines reach `onProgress` without the bullet; aborting sends
  `"interrupt"`.
- [X] T010 Run T005–T009 and see them fail (modules missing); record in `evidence.md`.

Implementation:

- [X] T011 Implement `packages/mcp/src/roots.ts` (data-model "Workspace root and path argument").
- [X] T012 Implement `packages/mcp/src/cli.ts` (research R3, R4): spawn with IPC, one-JSON-line
  rule, progress, interrupt on abort, wait for `exit` and end of output; `toToolResult()`.
- [X] T013 Implement `packages/mcp/src/schemas.ts` (input and output schemas of the four tools, from
  the CLI contracts) and `packages/mcp/src/server.ts` (framing, handshake, dispatch, errors, roots,
  progress, cancel, end of input), with the tool table in `packages/mcp/src/tools.ts` (definitions
  only for now) and the entry `packages/mcp/src/main.ts` (`--allow-writes`, `--help`).
- [X] T014 Run `pnpm typecheck` and the phase's test files (the full `pnpm test` ran at T001, T020, T036 and after the final fixes; see `evidence.md`); T005–T009 pass; record in `evidence.md`.

## Phase 3: User Story 1 – Run verify and read findings as data (P1) 🎯 MVP

**Goal**: `verify` runs the CLI and returns its report; cancel interrupts it on every system.
**Independent test**: stub app in a root, server with `--allow-writes`, call `verify`.

Tests first:

- [X] T015 [P] [US1] Write `packages/cli/tests/interrupt.test.ts` (contracts/cli-interrupt.md):
  start `node packages/cli/src/main.ts verify --json` with an IPC channel in a stub app whose check
  sleeps and starts a child; send `"interrupt"` → exit 5, `INTERRUPTED`, no report, the cleanup
  entry ran, the child is gone; same when the channel is disconnected; a run with a channel and no
  message ends normally (the channel does not keep it alive). (A run without a channel is covered by
  the existing `verify-command.test.ts`, which calls `run()` in process; `new` with a channel is not
  tested separately: `new` ignores the signal.)
- [X] T016 [P] [US1] Write `packages/mcp/tests/verify.test.ts`: passing stub app → not an error,
  structured content equals `.joist/verify-report.json` (SC-002); failing app → `isError`, finding
  with rule, `apps/api/src/a.ts`, line 4; not an app → `NOT_A_TARGET`; `app` outside the roots →
  `OUTSIDE_ROOTS` and no report written (SC-004); progress notifications with increasing `progress`
  when a token is sent, none without; a second call while running → `BUSY`; cancel → no response,
  `INTERRUPTED` never sent, no report, the stub's child gone (SC-005); end of input during a run
  interrupts it; the summary text says "not a pass" when the files changed during the run; the
  report validates against the `verify` output schema (SC-003); two runs on the unchanged app give
  structured results equal outside `run` (FR-023); default mode → unknown tool (SC-007).
- [X] T017 [US1] Run T015 and T016 and see them fail; record in `evidence.md`.

Implementation:

- [X] T018 [US1] Add the interrupt channel to `packages/cli/src/main.ts` (FR-006): when
  `process.send` exists, an `AbortController` aborted by `"interrupt"` or `disconnect`, passed as
  `Io.signal`; channel unreferenced.
- [X] T019 [US1] Implement `verify` in `packages/mcp/src/tools.ts` (contracts/tools.md): path check,
  `BUSY`, run, summary line, result.
- [X] T020 [US1] Run `pnpm typecheck` and `pnpm test`; T015 and T016 pass; record in `evidence.md`.

## Phase 4: User Story 2 – Read the last report without running anything (P1)

**Goal**: `read_report` and the report resources. **Independent test**: report on disk, read it.

Tests first:

- [X] T021 [US2] Write `packages/mcp/tests/report.test.ts`: `read_report` returns the report as
  structured content and the Markdown file in the text; `isError` false for a failed report; no file
  → `NO_REPORT`; another `schema` → `UNKNOWN_REPORT_SCHEMA`; `unchangedDuringRun: false` → "not a
  pass" in the summary; `app` outside the roots → `OUTSIDE_ROOTS`; works in the default mode;
  `resources/list` lists both files of each root that has them; `resources/read` returns them
  unchanged; any other URI or a file outside the roots → `-32002`; the report written by the real
  CLI on a stub app validates against the `read_report` output schema.
- [X] T022 [US2] Run T021 and see it fail; record in `evidence.md`.

Implementation:

- [X] T023 [US2] Implement `read_report` and the resources in `packages/mcp/src/tools.ts` and
  `packages/mcp/src/server.ts` (contracts/resources.md).
- [X] T024 [US2] Run `pnpm typecheck` and the phase's test files (the full `pnpm test` ran at T001, T020, T036 and after the final fixes; see `evidence.md`); T021 passes; record in `evidence.md`.

## Phase 5: User Story 3 – List profiles (P2)

Tests first:

- [X] T025 [P] [US3] Write `packages/cli/tests/profiles.test.ts` (contracts/cli-profiles.md):
  `profiles --json` prints exactly one line `{"ok":true,"command":"profiles","profiles":["web-business"]}`
  and exits 0; plain output one id per line; a positional or unknown option → `USAGE`, exit 2, error
  document with `command: "profiles"`; the usage text names `profiles`. (A clause "loads no module
  beyond those `new` loads" was dropped: see evidence T027.)
- [X] T026 [P] [US3] Write `packages/mcp/tests/profiles.test.ts`: `list_profiles` returns the CLI's
  document unchanged, validated against its output schema; works in the default mode; unknown
  argument → `INVALID_ARGUMENTS`.
- [X] T027 [US3] Run T025 and T026 and see them fail; record in `evidence.md`.

Implementation:

- [X] T028 [US3] Add `joist profiles [--json]` to `packages/cli/src/main.ts` (FR-005).
- [X] T029 [US3] Implement `list_profiles` in `packages/mcp/src/tools.ts`.
- [X] T030 [US3] Run `pnpm typecheck` and the phase's test files (the full `pnpm test` ran at T001, T020, T036 and after the final fixes; see `evidence.md`); T025 and T026 pass; record in `evidence.md`.

## Phase 6: User Story 4 – Create an app shell inside the workspace (P2)

Tests first:

- [X] T031 [US4] Write `packages/mcp/tests/new.test.ts`: invalid name → `INVALID_APP_NAME` with
  `rule`, nothing written; unknown profile → `UNKNOWN_PROFILE`; non-empty target →
  `TARGET_NOT_EMPTY`; `directory` outside the roots → `OUTSIDE_ROOTS`, the CLI never started;
  missing `name` → `INVALID_ARGUMENTS`; a valid call against a temporary copy of the CLI and the
  template (research R10) → the CLI's document (`ok`, `app`, `path`, `profile`, `versions`,
  `files`), validated against the output schema, and the folder exists.
- [X] T032 [US4] Run T031 and see it fail; record in `evidence.md`.
- [X] T033 [US4] Implement `new` in `packages/mcp/src/tools.ts`.
- [X] T034 [US4] Run `pnpm typecheck` and the phase's test files (the full `pnpm test` ran at T001, T020, T036 and after the final fixes; see `evidence.md`); T031 passes; record in `evidence.md`.

## Phase 7: User Story 5 – Same behaviour on Windows, macOS and Linux (P3)

- [X] T035 [US5] Write `packages/mcp/tests/stdio.test.ts`: start `node packages/mcp/src/main.ts`
  as a child process, complete `initialize`, `tools/list`, `list_profiles` and a stub `verify` (with
  `--allow-writes`) over real standard input and output; finding paths use `/`; closing standard
  input ends the server with exit 0; `--help` prints usage and exits 0; an unknown start option exits
  2. Run, see it fail, then fix what fails; record in `evidence.md`.
- [X] T036 [US5] Run the whole unit suite on Windows (this machine) and record it in `evidence.md`
  as the Windows evidence of SC-005 (owner answer Q6).
- [ ] T037 [US5] OWNER: run `pnpm test` on macOS once and record the result in `evidence.md`.

## Phase 8: Polish and cross-cutting

- [X] T038 [P] Update `docs/cli.md` (`joist profiles`, the interrupt channel) and write
  `docs/mcp.md` (start, `--allow-writes`, roots, tools, a client configuration example, limits).
- [X] T039 Measure durations (SC-009): time `list_profiles`, `read_report` and a stub `verify`
  through the test client on this machine and record the numbers in `evidence.md`.
- [X] T040 Check SC-006: `git diff` shows no dependency added to any `package.json` and no change
  to `pnpm-lock.yaml`; record in `evidence.md`.
- [ ] T041 OWNER: configure at least one real MCP client (for example Claude Code) with
  quickstart step 4, complete the User Story 1 flow, and record the client name and version, which
  of roots, progress and cancellation it supports, and its tool-call timeout (SC-008, Q4, Q5).
- [ ] T042 OWNER: run `verify` through the server on a real generated app (Docker, Semgrep) and
  record its duration; cancel one run and check no container is left (quickstart step 5).
- [ ] T043 OWNER: decide proposals P3 (roadmap catalog entry, Traceability row, Revision Log row)
  and P4 (constitution amendment or recorded exception) of the spec, and the three open questions.
- [ ] T045 OWNER: run the hosted CI (Linux) on this change once it is committed: it is the Linux
  evidence of SC-005, and it runs the CLI tests that cannot run on the development machine
  (`determinism.test.ts`, two `invalid-input.test.ts` cases, `template-versions.test.ts`) against the
  changed `packages/cli/src/main.ts`. Record the run in `evidence.md`.
- [ ] T044 OWNER: switch `.specify/feature.json` back to `specs/006-ref-app-identity-tenancy` (it
  points at 015 for this work), and log the hours for 015.

## Dependencies

- Setup (T001–T003) → Foundational (T004–T014) → stories.
- US1 (T015–T020) and US2 (T021–T024) are independent of each other after Phase 2; both P1.
- US3 (T025–T030) is independent; US4 (T031–T034) uses `list_profiles` only in its documentation,
  not in its tests.
- US5 (T035–T037) needs US1 and US3 (the stdio test calls both).
- Polish after the stories it documents.

## Parallel examples

- Phase 2: T004, T005, T006, T008, T009 are different files.
- US1: T015 (CLI test) and T016 (server test).
- US3: T025 and T026.

## Implementation strategy

MVP = Phase 1, Phase 2, US1 and US2 (the two P1 stories: run verify and read the report). Then
US3, US4, US5 and Polish if they fit in this run. Each phase ends with `pnpm typecheck` and
`pnpm test` recorded in `evidence.md`.
