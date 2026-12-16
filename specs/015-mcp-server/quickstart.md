# Quickstart: MCP Server Wrapping the `joist` CLI (015)

Validation guide. Details are in [contracts/](contracts/) and [data-model.md](data-model.md).

## Prerequisites

- Node.js 24 or newer, pnpm (`corepack enable`), a toolkit checkout with `pnpm install` done.
- For a real-app `verify`: the tools of the app's check list (Docker with Compose v2, Semgrep);
  not needed for the automated tests, which use stub apps.

## 1. Automated checks (any OS)

```bash
pnpm typecheck
pnpm test            # includes the `mcp` project and the new CLI tests
pnpm vitest run --project mcp   # the server's tests only
```

Expected: the `mcp` project and `packages/cli/tests/profiles.test.ts` and `interrupt.test.ts`
pass. On the development machine, five earlier failures remain (baseline in `evidence.md`).

## 2. The CLI additions

```bash
node packages/cli/src/main.ts profiles --json
# {"ok":true,"command":"profiles","profiles":["web-business"]}
```

## 3. Start the server by hand

```bash
node packages/mcp/src/main.ts --help
```

Then type one line on standard input:

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"manual","version":"0"}}}
```

Expected: one line with `"protocolVersion":"2025-11-25"` and `"serverInfo":{"name":"joist",...}`.
After `{"jsonrpc":"2.0","method":"notifications/initialized"}` and
`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`: only `list_profiles` and `read_report` (read-only
default). Restart with `--allow-writes`: `verify` and `new` too.

## 4. Configure a client (owner task, SC-008)

Register a stdio server whose command is `node` with arguments
`<toolkit>/packages/mcp/src/main.ts --allow-writes`, started in the app's folder (or with the app
folder as a workspace root). Then, from the agent: call `list_profiles`, `verify`, `read_report`.
Record the client name and version, which of roots, progress and cancellation it supports, and how
long a real `verify` took, in `evidence.md`. `docs/mcp.md` has the same steps for users.

## 5. Cancellation on a real app (owner task, SC-005 on macOS and a real app)

Start `verify` from a client and cancel it while a check runs. Expected: the client stops waiting,
no `.joist/verify-report.json` exists, `docker compose ps` in the app shows no service left by the
run.
