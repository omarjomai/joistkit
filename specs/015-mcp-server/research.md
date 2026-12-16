# Research: MCP Server Wrapping the `joist` CLI (015)

All decisions below are made; the three open questions of the spec are taken with their
recommended option A and can still be changed by the owner.

## R1 – Protocol revision

- **Decision**: pin MCP revision `2025-11-25`, the last revision with the `initialize` handshake.
  The server also accepts `2025-06-18` when a client asks for it (both define `structuredContent`,
  `outputSchema` and tool annotations the same way for what this server uses). Any other requested
  version is answered with `2025-11-25`, as the negotiation rule says.
- **Rationale**: read from the official specification on 2026-12-15 (modelcontextprotocol.io,
  versioning, lifecycle, stdio transport, tools, resources, roots, progress, cancellation). The
  current revision is `2026-07-28`; it removes the `initialize` handshake (each request carries its
  version in `_meta`, servers implement `server/discover`), removes `ping`, and deprecates roots.
  Its stdio section says a client probes with `server/discover` and falls back to `initialize` on a
  non-modern error, so an `initialize` server stays reachable. Building on `2025-11-25` keeps the
  protocol subset small and matches what clients shipped through 2026.
- **Alternatives**: `2026-07-28` only (would drop roots, the basis of FR-014, and needs the new
  per-request metadata; revisit when the owner's clients require it, see "Risks" below); support both (twice
  the protocol code, against constitution VIII).
- **Facts used** (exact names): `initialize` → `protocolVersion`, `capabilities`, `serverInfo`
  (`name`, `version`), `instructions`; `notifications/initialized`; `tools/list` → `tools[]` with
  `name`, `title`, `description`, `inputSchema`, `outputSchema`, `annotations`; `tools/call`
  (`name`, `arguments`, `_meta.progressToken`) → `content[]`, `structuredContent`, `isError`; a
  tool returning structured content SHOULD also return the serialized JSON as text; unknown tool is
  JSON-RPC `-32602`; invalid arguments are a tool result with `isError: true`;
  `notifications/progress` (`progressToken`, `progress` increasing, `total`, `message`);
  `notifications/cancelled` (`requestId`, `reason`) and no response for a cancelled request;
  `resources/list` (`uri`, `name`, `mimeType`) and `resources/read` → `contents[]` (`uri`,
  `mimeType`, `text`); a missing resource is `-32002` in `2025-11-25` (`-32602` in `2026-07-28`);
  `roots/list` (server to client) → `roots[]` (`uri` `file://…`, `name`) and
  `notifications/roots/list_changed`; stdio: one JSON-RPC message per line, no embedded newlines,
  nothing but protocol messages on standard output, logging on standard error, exit on end of
  input.
- **Checked in a second read of the `2025-11-25` pages**: `ping` exists ("The receiver MUST respond
  promptly with an empty response", result `{}`); a missing resource SHOULD be `-32002` ("Resource
  not found: `-32002`", a SHOULD, not a MUST); the annotation keys `readOnlyHint` (default false),
  `destructiveHint` (default true), `idempotentHint` (default false), `openWorldHint` (default true)
  come from the `2025-11-25` schema page, read through a summary of that long page rather than
  verbatim. The server always sends all four keys, so it does not depend on the defaults. The
  owner's client run (SC-008) confirms how clients treat them.

## Risks

- **Protocol drift**: the current revision `2026-07-28` drops `initialize` and deprecates roots.
  Clients that speak only `2026-07-28` reach this server through their documented fallback to
  `initialize` (tested: `server/discover` → `-32601`); if a client the owner uses has no fallback,
  supporting `2026-07-28` is a follow-up spec.
- **Batching**: not used; the server answers a JSON array with an invalid-request error.

## R2 – Protocol implementation (owner answer Q1)

- **Decision**: Node.js standard library only: `node:readline`-free line splitting on the input
  stream, `JSON.parse`, `node:child_process`, `node:fs`, `node:path`, `node:url`. TypeScript run
  directly by Node.js 24 (erasable syntax only, `.ts` import suffixes), like the CLI.
- **Alternatives**: the official TypeScript SDK (first runtime dependency of a toolkit package,
  plus a schema library; rejected by the owner).

## R3 – How the server reaches the CLI

- **Decision**: one child process per call: `spawn(process.execPath, [cliMain, ...args, '--json'],
  { cwd, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] })`, no shell. `cliMain` is the CLI of the same
  checkout (`../../cli/src/main.ts` from the server's own file); the server's tests may pass another
  path (a fake CLI) through the same option. Standard output must be exactly one JSON line;
  standard error lines starting with `• ` are progress, the rest goes to the server's standard
  error. The call ends on the child's `exit` event plus the end of its output streams (see R4).
- **Alternatives**: importing `run()` in the server process (shares the CLI's process-wide signal
  handlers and `process.exit`; arguably bypasses the CLI's process contract).

## R4 – Interrupting a run on every system (open question 1)

- **Decision**: option A. When the CLI is started with an IPC channel (only a wrapper can open one),
  it creates an `AbortController`, passes its signal to `run()` (the existing `Io.signal`, already
  honoured by `verify`), aborts on the message `"interrupt"` and on the channel's `disconnect`, and
  unreferences the channel so it never keeps the CLI alive. The server sends `"interrupt"` on a
  cancel and on its own shutdown; if the server dies, the channel closes and the CLI interrupts
  itself.
- **Spike (2026-12-15, Windows 11, Node.js 24.21.0)**, two scratch scripts outside the repository:
  a child that waits 5 s with this handler stopped 271 ms after start when sent `"interrupt"` at
  300 ms of parent time, and 280 ms after start when the parent disconnected the channel; a child
  left alone exited normally after its 200 ms wait (exit 0). Finding: after the parent disconnects,
  the child's `exit` event fires but the parent's `close` event did not within 8 s, so the server
  waits for `exit` and the end of standard output, not `close`.
- **Alternatives**: B, a process-tree kill (cleanup entries skipped, containers left up); C, a
  signal on POSIX plus a tree kill on Windows (two behaviours). A forced kill after a grace period is
  not added: no measured case needs it (constitution VIII); a CLI that hangs after an interrupt is a
  CLI bug.

## R5 – Consent and modes (owner answer Q3)

- **Decision**: read-only by default; `--allow-writes` lists `verify` and `new`. Annotations as in
  spec FR-013. Every path argument is confined to the workspace roots (R6). No elicitation.
- **Rationale**: `verify` runs the commands of the app's own check list (arbitrary code from the
  repository) and writes report files; `new` writes a folder. Off by default is the safest choice;
  the person opts in once, in the client's server configuration.

## R6 – Workspace roots

- **Decision**: if the client declares the `roots` capability, the server sends `roots/list` after
  `notifications/initialized` and again on `notifications/roots/list_changed`; until the answer
  arrives, tool calls wait for it (an error answer falls back to the start folder; a client that
  never answers breaks the protocol and is not worked around). Only `file://` roots count. Without the capability, or with an
  empty list, the start folder is the only root. A path is inside a root when its real path
  (`fs.realpathSync.native` of the path, or of its nearest existing parent for a folder `new` will
  create) equals the root's real path or starts with it plus a separator; compared
  case-insensitively on Windows and macOS.
- **Alternatives**: trust annotations only (no enforcement), or accept any path (SC-004 fails).

## R7 – Concurrency (open question 2)

- **Decision**: option A: one `verify` at a time per server process; a second call gets `BUSY`.

## R8 – Profile list (open question 3)

- **Decision**: option A: `joist profiles [--json]` in the CLI, contract in
  `contracts/cli-profiles.md`; the CLI's `determinism.test.ts` keeps its list of modules loaded by
  `joist new` (profiles adds no module).

## R9 – Output schemas and the contract test (SC-003)

- **Decision**: JSON Schema (2020-12 subset: `type`, `properties`, `required`, `items`, `enum`,
  `additionalProperties`) written from the CLI contracts in `packages/mcp/src/schemas.ts`. A test
  helper checks a value against that subset, and the tests check real CLI output (`profiles`,
  `verify` on stub apps, `new` errors) against the schemas, both ways: every required field present
  and no field the schema does not declare.
- **Alternatives**: a schema library (a dependency); no output schemas (FR-010 fails).

## R10 – Tests

- **Decision**: Vitest, a new `mcp` project in the root `vitest.config.ts`, files in
  `packages/mcp/tests/`. An in-repository test client (`tests/client.ts`) speaks the protocol over
  streams: in process for most tests (the server's `startServer` takes input and output streams)
  and over a real child process for the stdio test of `main.ts`. Stub apps come from the CLI's own
  test helper (`packages/cli/tests/verify-stub.ts`), so `verify` needs no Docker and runs on every
  system. A fake CLI script drives every CLI error code (SC-001).
- **Real-app runs** (Docker, Semgrep) and real clients are owner tasks.
- **Known environment issue on the development machine**: the repository sits in a OneDrive folder
  whose files are cloud reparse points; Node's `readdir(withFileTypes)` reports them as symbolic
  links, so the real `joist new` fails there with `INTERNAL` ("template.json lists README.md, which
  the template does not have"). Five CLI and package tests already fail on `main` there for this
  and related reasons (baseline in `evidence.md`). The server's test of a real `new` copies the
  CLI and the template to a temporary folder first, so it does not depend on that.

## R11 – Durations (owner answer Q4)

- **Decision**: no duration target. The tests log, and `evidence.md` records, the measured time of
  `list_profiles`, `read_report` and a stub `verify` on the development machine. A real-app `verify`
  and the clients' tool-call timeouts are owner measurements (tasks marked OWNER).
