# Contract: resources of the `joist` MCP server

Read-only, available in every mode.

## `resources/list`

For each workspace root, in root order, when `<root>/.joist/verify-report.json` exists:

| Field | JSON report | Markdown report |
| --- | --- | --- |
| `uri` | `file://` URL of `<root>/.joist/verify-report.json` | `file://` URL of `<root>/.joist/verify-report.md` |
| `name` | `verify-report.json` | `verify-report.md` |
| `title` | `Verify report of <root folder name> (JSON)` | `Verify report of <root folder name>` |
| `mimeType` | `application/json` | `text/markdown` |

The Markdown entry is listed only when that file exists. A report file whose real path (after
following links, including a linked `.joist` folder) is outside every root is not listed. Only the report files of the roots
themselves are listed (not of apps in sub-folders; use `read_report` with `app` for those).

## `resources/read`

- `params.uri` must be one of the addresses `resources/list` would return now; anything else
  (another file, a path outside the roots, a missing file) → JSON-RPC error `-32002`,
  `data: { uri }`.
- Result: `{ contents: [ { uri, mimeType, text } ] }` with the file's text unchanged.
- The JSON report's `schema` must be `joist-verify-report/1`; otherwise error `-32002` with
  message `UNKNOWN_REPORT_SCHEMA: ...` (FR-009).
