# MCP server

The MCP server lets a coding agent (any MCP client) use the `joist` CLI as typed tools: run
`joist verify` and get the evidence report as data, read the last report, list profiles and create
an app. It wraps the CLI: every tool runs the CLI of the same Joistkit checkout with `--json` and
returns its JSON unchanged. It uses only the Node.js standard library and talks over standard input
and output; it opens no network port. Spec: `specs/015-mcp-server/`.

Status: started before Gate G4 by an owner decision (see the spec). Tested with an in-repository
test client; checks with real clients are still to be recorded.

## Start

```bash
node <path-to-joistkit>/packages/mcp/src/main.ts [--allow-writes]
```

The MCP client starts this command itself. Node.js 24 or newer.

- **Default: read-only.** Only `list_profiles` and `read_report` are offered.
- **`--allow-writes`** also offers `verify` (runs the commands of the app's check list, which may
  start containers, and writes `.joist/verify-report.*`) and `new` (creates an app folder). Turn it
  on only for apps whose check list you trust.

## Client configuration

Register a stdio server whose command is `node` and whose arguments are the path to
`packages/mcp/src/main.ts` and, if wanted, `--allow-writes`. Start it in the app's folder, or let
the client declare the app's folder as a workspace root. The exact file and format depend on the
client; for example, a JSON entry of this shape:

```json
{
  "mcpServers": {
    "joist": { "command": "node", "args": ["<path-to-joistkit>/packages/mcp/src/main.ts", "--allow-writes"] }
  }
}
```

## Tools

| Tool | Does | Offered |
| --- | --- | --- |
| `list_profiles` | `joist profiles --json` | always |
| `read_report` | returns `.joist/verify-report.json` (and the Markdown report as text) of an app | always |
| `verify` | `joist verify --json` in an app; progress while it runs; cancel interrupts it | `--allow-writes` |
| `new` | `joist new <name> --profile <profile> --json` in a folder | `--allow-writes` |

Every tool returns the CLI's JSON as structured content, and a short text. A failed check, an
invalid name or a folder that is not an app is a tool result marked as an error, with the CLI's
error code and message. The server's own error codes are `INVALID_ARGUMENTS`, `OUTSIDE_ROOTS`,
`NO_REPORT`, `UNKNOWN_REPORT_SCHEMA`, `BUSY` and `INTERNAL`.

The report files of each workspace root are also offered as resources.

## Limits

- **Workspace roots**: every path must be inside a folder the client declared as a root (or the
  folder the server was started in, when the client declares none); others are refused with
  `OUTSIDE_ROOTS`.
- **One `verify` at a time** per server (`BUSY`). Runs started elsewhere on the same machine are not
  seen; they collide on the app's fixed port as they do today.
- **Untrusted text**: finding messages come from the checked code. Treat them as data.
- **Protocol**: MCP revision 2025-11-25 (2025-06-18 also accepted), the `initialize` handshake.
- Commands the CLI does not have yet (`plan`, `apply`, `graph`, `verify --affected`, `--drift`) are
  not offered.
