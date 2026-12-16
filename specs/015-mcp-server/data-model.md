# Data Model: MCP Server Wrapping the `joist` CLI (015)

The server keeps no data on disk. These are its in-memory entities and the documents it passes
through.

## Server mode

| Field | Type | Rule |
| --- | --- | --- |
| `allowWrites` | boolean | `false` unless started with `--allow-writes` (FR-012). Fixed for the life of the process. |

## Session

| Field | Type | Rule |
| --- | --- | --- |
| `protocolVersion` | `"2025-11-25"` or `"2025-06-18"` | Set by `initialize` (contracts/mcp-protocol.md). |
| `clientRoots` | capability flag | Whether the client declared `roots`. |
| `roots` | list of absolute real paths | From `roots/list` (`file://` URIs only); the start folder when the client has no roots capability or returns none (FR-014). |
| `pendingRoots` | promise or none | A `roots/list` request in flight; tool calls wait for it. |
| `runs` | map request id → Run | Calls in progress, for cancellation. |

State: `new` → (`initialize` answered) → `ready` (after `notifications/initialized`) → `closed`
(end of input). Requests other than `initialize` and `ping` before `initialize` get an
invalid-request error.

## Run

| Field | Type | Rule |
| --- | --- | --- |
| `requestId` | string or number | The `tools/call` id. |
| `tool` | tool name | |
| `progressToken` | string or number, optional | From `params._meta.progressToken`. |
| `progress` | integer | Starts at 0, +1 per progress line (strictly increasing). |
| `cancelled` | boolean | Set by `notifications/cancelled`; a cancelled run gets no response. |
| `abort` | AbortController | Aborting sends `"interrupt"` to the CLI (contracts/cli-interrupt.md). |

At most one Run with tool `verify` at a time (FR-018, `BUSY`).

## Workspace root and path argument

- A root is an absolute path, stored as its real path (symbolic links resolved).
- A path argument (`app` of `verify` and `read_report`, `directory` of `new`) is resolved against the
  first root when relative. It is inside a root when its real path (for a missing path, the real
  path of its nearest existing parent joined with the rest) equals the root or starts with the root
  plus a separator. Comparison is case-insensitive on Windows and macOS (FR-014).

## Documents passed through unchanged

- **CLI success**: the one JSON document the CLI printed (`cli-new.md`, `evidence-report.md`,
  `contracts/cli-profiles.md`).
- **CLI error**: `{ ok: false, command, error: { code, message, rule? } }` (cli-new, cli-verify).
- **Server error**: the same shape, `command` = the tool name, codes in contracts/tools.md.
- **Evidence report**: `joist-verify-report/1`, read from `.joist/verify-report.json` (FR-009).

## Tool result (per call)

| Field | Value |
| --- | --- |
| `structuredContent` | the document above, unchanged |
| `isError` | `true` when the document has `ok: false`, except `read_report`, which is `false` whenever a report was read |
| `content` | text blocks: a short summary or the Markdown report, then the serialized JSON |
