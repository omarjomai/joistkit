# Implementation Plan: MCP Server Wrapping the `joist` CLI

**Branch**: `015-mcp-server` (no branch; uncommitted) | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/015-mcp-server/spec.md`. Started before G4 by owner
decision 2026-12-15 (spec, "Gate Exception").

## Summary

A local MCP server, `packages/mcp`, that an MCP client starts over standard input and output. It
offers four tools (`list_profiles`, `read_report`, `verify`, `new`) and the report files as
resources. Every command runs the `joist` CLI of the same checkout as a child process with
`--json`, and the CLI's JSON is returned unchanged as structured content. The server is read-only
unless started with `--allow-writes`; every path is confined to the client's workspace roots. Two
small CLI additions make the wrapper possible without bypassing the CLI: `joist profiles [--json]`
and an interrupt message on an inter-process channel, so cancelling a run works the same on every
system. Standard library only; protocol revision `2025-11-25` (research R1).

## Technical Context

**Language/Version**: TypeScript (strict, erasable syntax only) run directly by Node.js 24 or newer,
like the CLI.

**Primary Dependencies**: none at run time (Node.js standard library). Tests use the repository's
existing Vitest.

**Storage**: none. Reads `.joist/verify-report.json` and `.md` written by the CLI.

**Testing**: Vitest project `mcp` (new, in the root `vitest.config.ts`); CLI tests in the existing
`cli` project. In-repository test MCP client; stub apps from `packages/cli/tests/verify-stub.ts`; a
fake CLI script for error codes.

**Target Platform**: Windows, macOS, Linux (CI: Linux; Windows: recorded local run).

**Project Type**: local stdio protocol server wrapping a CLI.

**Performance Goals**: none set (owner answer Q4). Durations are measured and recorded (R11).

**Constraints**: no new dependency, no network listener, nothing but protocol messages on standard
output, CLI behaviour unchanged except FR-005 and FR-006.

**Scale/Scope**: 4 tools, 2 resources per root, 1 new CLI command, 1 CLI interrupt channel. Size S,
4 to 5 engineer-days (spec, "Size").

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies how | Status |
| --- | --- | --- |
| I. Executable Rules | No new rule. The server's own guarantees (wrap only, roots, read-only default) are tests, not prose. | Pass |
| II–IV | Not touched: no module, contract or security rule changes. Roots confinement and the read-only default reduce what an agent can do. | Pass |
| V. Verified Before Done | Tasks are done only with their check recorded in `evidence.md`. `verify` itself is unchanged; the server only carries its report. | Pass |
| VI. Toolkit, Not Runtime | The server wraps the CLI as a child process and never imports CLI logic. The CLI stays non-interactive: the interrupt channel is not standard input and exists only when a wrapper opens it. `joist profiles` has `--json` and is deterministic. | Pass |
| VII. Measured | No speed or quality claim; durations recorded as measurements only; a benchmark before any claim (owner answer Q8). | Pass |
| VIII. Prove Reuse First | **Violated by schedule**: the MCP server is post-v1 and must wait for app #2. Started before G4 by owner decision 2026-12-15 (Complexity Tracking). Scope stays minimal: only existing commands, no elicitation, no forced-kill timer, no machine-wide lock. | Exception (owner) |
| Out of v1 | "MCP server" is listed. Same exception; amendment proposed (spec P4). | Exception (owner) |
| Stack table | Vitest for tests; no new tool. | Pass |

**Post-design re-check** (after research, data model and contracts): unchanged. The design adds no
dependency, no configuration beyond the one start flag the owner asked for (read-only mode), and no
command the CLI does not have.

## Project Structure

### Documentation (this feature)

```text
specs/015-mcp-server/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md  tasks.md  evidence.md
├── contracts/
│   ├── mcp-protocol.md     # handshake, framing, errors, progress, cancel, roots, modes
│   ├── tools.md            # list_profiles, read_report, verify, new: inputs, outputs, annotations
│   ├── resources.md        # the report resources
│   ├── cli-profiles.md     # joist profiles [--json]
│   └── cli-interrupt.md    # the CLI's interrupt channel
└── checklists/requirements.md
```

### Source Code (repository root)

```text
packages/mcp/
├── package.json            # private, no dependencies, engines node >=24
├── tsconfig.json           # extends tsconfig.base.json, like packages/cli
├── src/
│   ├── main.ts             # entry: reads the start flag, serves standard input and output
│   ├── server.ts           # protocol core: framing, dispatch, handshake, roots, cancel, progress
│   ├── tools.ts            # the four tools and the report resources
│   ├── schemas.ts          # input and output schemas (from the CLI contracts)
│   ├── cli.ts              # runs the CLI as a child process; interrupt; progress lines
│   └── roots.ts            # workspace roots and path confinement
└── tests/
    ├── client.ts           # in-repository test MCP client (streams and child process)
    ├── fake-cli.mjs        # prints a chosen CLI result, for every error code
    ├── schema-check.ts     # checks a value against the schema subset (R9)
    └── *.test.ts
packages/cli/src/main.ts    # + `profiles` command, + interrupt channel (FR-005, FR-006)
packages/cli/tests/profiles.test.ts, interrupt.test.ts   # new CLI tests
docs/cli.md                 # + `joist profiles`, + interrupt channel
docs/mcp.md                 # new: how to start the server and configure a client
vitest.config.ts, tsconfig.json, pnpm-workspace.yaml   # register packages/mcp
```

**Structure Decision**: a new private workspace package next to the CLI, started the same way
(`node <toolkit>/packages/mcp/src/main.ts`). It is registered in `pnpm-workspace.yaml`; `pnpm
install` found the lockfile up to date (no importer for a package without dependencies), so the
lockfile does not change.

## Design Notes

- **Calling the CLI** (R3): `runCli({ args, cwd, signal, onProgress })` resolves to `{ exitCode,
  json }` or an `INTERNAL` error when standard output is not exactly one JSON line. Abort sends
  `"interrupt"` over the channel.
- **Results** (contracts/tools.md): `content` holds a short text (the CLI-style summary for
  `verify`, the Markdown report for `read_report`) and the serialized JSON; `structuredContent` is
  the CLI JSON unchanged; `isError` is `true` for `ok: false`.
- **Cancellation**: the server marks the request cancelled, aborts the run and never answers it.
  On end of input (client gone) the server aborts every run, waits for the CLIs to exit, then exits.
- **Busy**: one `verify` per server (R7).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| VIII / Out of v1: MCP server before G4 and app #2 | Owner decision 2026-12-15: agents get typed tools and structured findings now | Waiting for G4 is the constitution's default; the owner chose not to wait. Recorded as an exception; amendment or Revision Log row proposed (spec P3, P4), not applied |
| Two CLI additions (`profiles`, interrupt channel) | Without them the server must bypass the CLI (import the profile list) or leave Windows runs uninterruptible with cleanup skipped | Importing `PROFILE_IDS` breaks VI; a tree kill leaves containers running (research R4) |
| `--allow-writes` start flag | Owner answer Q3: a read-only mode, safest default | No flag means writing tools are always on, the less safe default |
