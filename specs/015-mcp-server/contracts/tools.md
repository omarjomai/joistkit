# Contract: tools of the `joist` MCP server

Common rules:
- Every tool result has `structuredContent` (the JSON document), `isError` (`true` exactly when the
  document has `ok: false`; for `read_report` only when no report could be read) and `content` (text blocks: first a summary or the Markdown report,
  last the serialized JSON).
- Invalid arguments (wrong type, unknown property, missing required) → tool result with
  `{ ok: false, command: <tool>, error: { code: "INVALID_ARGUMENTS", message } }`; the CLI is not
  started.
- Path arguments (`app`, `directory`): optional; relative to the first workspace root or absolute;
  default the first root. Outside every root → `OUTSIDE_ROOTS`, nothing read, nothing started. The
  report files `read_report` reads are checked the same way by their real path, so a `.joist`
  folder or report file that links outside every root → `OUTSIDE_ROOTS`.
- Output schemas: `type: "object"` with `oneOf` [success document, error document]; written in
  `packages/mcp/src/schemas.ts` from the CLI contracts and checked against real CLI output (SC-003).

Server error codes (shape of the CLI error document, `command` = tool name):

| Code | Tool | When |
| --- | --- | --- |
| `INVALID_ARGUMENTS` | all | arguments do not match the input schema |
| `OUTSIDE_ROOTS` | read_report, verify, new | the path resolves outside every workspace root |
| `NO_REPORT` | read_report | no `.joist/verify-report.json` in the app root (message says to run verify) |
| `UNKNOWN_REPORT_SCHEMA` | read_report | the report's `schema` is not `joist-verify-report/1` |
| `BUSY` | verify | a `verify` of this server is running |
| `INTERNAL` | all that run the CLI | the CLI's standard output was not exactly one JSON line (message: exit status and first line), or the report file could not be parsed |

CLI error codes pass through unchanged: `USAGE`, `MISSING_PROFILE`, `INVALID_APP_NAME`,
`UNKNOWN_PROFILE`, `TARGET_NOT_EMPTY`, `TARGET_NOT_WRITABLE`, `NOT_A_TARGET`, `TEMPLATE_TOO_OLD`,
`INVALID_CHECK_LIST`, `INTERRUPTED`, `INTERNAL` (with `rule` for `INVALID_APP_NAME`).

## `list_profiles`

- Listed: always. Annotations: `readOnlyHint: true`, `destructiveHint: false`,
  `idempotentHint: true`, `openWorldHint: false`.
- Input: `{}` (no properties, `additionalProperties: false`).
- Runs: `joist profiles --json` in the start folder.
- Success: `{ ok: true, command: "profiles", profiles: string[] }` (contracts/cli-profiles.md).
- Text: the ids, comma separated.

## `read_report`

- Listed: always. Annotations: `readOnlyHint: true`, `destructiveHint: false`,
  `idempotentHint: true`, `openWorldHint: false`.
- Input: `{ app?: string }`.
- Runs: nothing; reads `<app>/.joist/verify-report.json` and `.md`.
- Success: the report (`joist-verify-report/1`, spec 005 `contracts/evidence-report.md`); `isError`
  is `false` even when the report's `ok` is `false` (reading worked; the report says it failed).
- Text: first a summary line (see `verify`), then the Markdown report as written by the CLI (when
  the file exists), then the JSON.

## `verify`

- Listed: only with `--allow-writes`. Annotations: `readOnlyHint: false`, `destructiveHint: false`,
  `idempotentHint: false`, `openWorldHint: true`.
- Input: `{ app?: string }`.
- Runs: `joist verify --json` with the app root as working folder; progress lines forwarded
  (contracts/mcp-protocol.md); cancellable.
- Success (exit 0) and failed checks (exit 5 with a report): the report; `isError` = `!report.ok`.
- Errors: CLI error document (`NOT_A_TARGET`, `TEMPLATE_TOO_OLD`, `INVALID_CHECK_LIST`, `USAGE`,
  `INTERRUPTED`, `INTERNAL`), or `BUSY`, `OUTSIDE_ROOTS`, `INVALID_ARGUMENTS`.
- Summary line: `joist verify: <result>. <passed> passed, <failed> failed, <couldNotRun> could not
  run; <notBuilt> not built yet; <findings> findings.` plus, when
  `fingerprint.unchangedDuringRun` is `false`, ` The files changed during the run, so this is not a
  pass.` plus ` Report: .joist/verify-report.md`.

## `new`

- Listed: only with `--allow-writes`. Annotations: `readOnlyHint: false`, `destructiveHint: false`,
  `idempotentHint: false`, `openWorldHint: false`.
- Input: `{ name: string, profile: string, directory?: string }` (`name` and `profile` required).
- Runs: `joist new <name> --profile <profile> --json` with `directory` as working folder. `name` is
  passed unchanged; the CLI validates it. Not interruptible: a cancel drops the response.
- Success: `{ ok: true, command: "new", app, path, profile, versions: { toolkit, template,
  designSystem }, files: string[] }` (spec 003 `contracts/cli-new.md`).
- Text: `Created <path>/ (<profile>, <n> files).`
