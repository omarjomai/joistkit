# Contract: MCP protocol subset of the `joist` MCP server

## Start

```text
node <toolkit>/packages/mcp/src/main.ts [--allow-writes] [--help]
```

- Started by an MCP client as a local process; the working folder is the start folder (the root
  used when the client declares none).
- `--allow-writes`: lists `verify` and `new` (default: read-only, FR-012).
- `--help`: prints usage to standard output and exits 0 (before any protocol traffic).
- An unknown option: usage on standard error, exit 2.

## Transport

- JSON-RPC 2.0, UTF-8, one message per line on standard input and standard output, no embedded
  newlines. Standard output carries protocol messages only; diagnostics go to standard error.
- A line that is not valid JSON: error `-32700` (id `null`). A JSON array (batch) or a message
  without `jsonrpc: "2.0"`: error `-32600`.
- End of input: every running call is interrupted, the server waits for its CLI processes to exit,
  then exits 0.

## Handshake

- `initialize` (params `protocolVersion`, `capabilities`, `clientInfo`) → result:

  ```json
  { "protocolVersion": "2025-11-25",
    "capabilities": { "tools": { "listChanged": false }, "resources": { "listChanged": false } },
    "serverInfo": { "name": "joist", "title": "Joistkit", "version": "<toolkit version>" },
    "instructions": "<one paragraph: tools, read-only unless --allow-writes, roots>" }
  ```

  `protocolVersion` echoes the client's when it is `2025-11-25` or `2025-06-18`, else
  `2025-11-25`.
- `notifications/initialized`: if the client declared `capabilities.roots`, the server sends
  `roots/list` (see Roots).
- `ping` → `{}` at any time.
- Any other request before `initialize`: error `-32600`.

## Methods

| Method | Result or error |
| --- | --- |
| `tools/list` | `{ tools: [...] }` (contracts/tools.md); writing tools only with `--allow-writes` |
| `tools/call` | tool result; unknown or unlisted tool → error `-32602` |
| `resources/list` | `{ resources: [...] }` (contracts/resources.md) |
| `resources/read` | `{ contents: [...] }`; an address that is not a listed report → error `-32002` with `data.uri` |
| `resources/templates/list` | `{ resourceTemplates: [] }` |
| any other method | error `-32601` |
| a notification the server does not know | ignored |

Responses from the client to the server's own requests are matched by id; others are ignored.

## Progress

When `tools/call` carries `params._meta.progressToken`, each CLI progress line becomes:

```json
{ "jsonrpc": "2.0", "method": "notifications/progress",
  "params": { "progressToken": <token>, "progress": <1, 2, ...>, "message": "<line without the bullet>" } }
```

No `total` (the number of checks is the CLI's to know). No progress after the response.

## Cancellation

`notifications/cancelled` with `requestId` of a running call: the server aborts it (the CLI gets
`"interrupt"`, contracts/cli-interrupt.md) and sends **no** response for that id. Unknown or
finished ids are ignored.

## Roots

- Server → client `roots/list` (id `"roots-<n>"`); the result's `roots[].uri` values with the
  `file:` scheme become the roots (real paths). An error result or an empty list: the start folder.
- `notifications/roots/list_changed`: the server asks again.
- A tool call that arrives while a `roots/list` is in flight waits for its answer. The protocol
  requires the client to answer; an error answer falls back to the start folder. A client that
  never answers is out of contract (there is no timer, constitution VIII).

## Errors (JSON-RPC)

| Code | When |
| --- | --- |
| `-32700` | parse error |
| `-32600` | invalid request (batch, missing `jsonrpc`, request before `initialize`) |
| `-32601` | unknown method |
| `-32602` | unknown tool, or `params` not an object |
| `-32002` | unknown resource |
| `-32603` | unexpected server failure (never for a CLI error, which is a tool result) |
