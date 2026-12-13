# Data Model: Architecture Checks and `codebase verify`

Nothing here is stored in a database. These are the shapes of the check list (a file in the app),
the results verify builds in memory, and the report it writes. Field-level contracts are in
`contracts/check-list.md` and `contracts/evidence-report.md`.

## Check list (`codebase.checks.json`, app root)

| Field | Meaning | Rules |
| --- | --- | --- |
| `schema` | format version, `1` | an unknown value is a target error |
| `kind` | `app` (005b adds `toolkit`) | |
| `profile` | `web-business` | |
| `templateVersion` | `"4"`; the only place an app records its template version | below 4 is refused (FR-025) |
| `tools` | named tools: `version` (the command that prints it) and, optionally, `requires` (an exact version or `>=<major>`), `title` (the name used in messages), `ready` (a command that must exit 0, for example a running daemon) and `install` (a hint) | used by the CI preflight and by verify; both check the tools that the entries of the run name |
| `ruleInfo` | optional notes per rule number for the report's rules table: `part` (the part of the rule that the checks cover, for example "type level") and `note` (for example rule 8's known gaps) | |
| `checks[]` | ordered entries, see Check | ids unique; `needs` point to earlier entries |
| `notBuilt[]` | `{ rule, part?, spec }` for rules a later spec adds (while 005 is being built, also entries with spec `005` for its own checks not added yet; the released list has none) | every rule 1 to 12 is covered by a check or by one of these, else the list is refused (FR-018) |

## Check (one entry of `checks[]`)

| Field | Meaning |
| --- | --- |
| `id`, `title` | stable id (also printed in CI step headers; lowercase letters, digits and `-`) and a short title |
| `rules` | rule numbers as strings; empty for plain steps (install, build) |
| `command` | argument array, never a shell string; the same for CI and verify |
| `cwd`, `env` | optional working folder (relative, inside the app) and environment (text values); applied by both readers, and winning over a value the caller set. Values are literals (the app name in the compose project is written by `codebase new`) |
| `needs` | ids that must have passed, or this entry is "could not run" |
| `tools` | tool names it needs at the pinned version |
| `timeoutSeconds` | a positive number; default 600 |
| `always` | `true` for cleanup entries that run even after a failure |
| `report` | how verify reads findings: `format`, extra `args`/`env` that verify adds (they may add a report file, never change the exit status; the text `{report}` in them becomes the path of that file under `.codebase/tmp/`, relative to the entry's folder), `defaultRule`, `ruleMap` (the first entry whose `code` prefix and `message` pattern match gives the label), and for `exit` the fixed `file` and `message` |

Formats (six): `tsc`, `eslint`, `vitest`, `playwright`, `findings` (the common JSON file written
by `codebase-check` programs), `exit` (no parser; a failure is one finding at the entry's fixed
`report.file`, line 1, with a fixed message).

## Check result (in memory, then in the report)

| Field | Meaning |
| --- | --- |
| `result` | `passed`, `failed` or `could-not-run` |
| `exitStatus` | the command's exit status, or null when it did not run to an end |
| `reason` | for `could-not-run`: missing tool, wrong version, timeout, blocked by `needs`, unreadable output, or exit 0 with failing findings |
| `findings[]` | failing findings, sorted |
| `notes[]` | findings that do not fail (for example security findings below high) |

State rules (FR-004): exit 0 and no failing finding → passed; non-zero and at least one failing
finding read → failed; anything else → could-not-run. "Not built yet" is never a check result; it
appears only in the rules table.

## Finding

`{ rule, code, file, line, column?, message }`. `rule` is a rule number or one of the labels
`build`, `typecheck`, `lint`, `tests`, `e2e`, `silencing`. `file` is relative to the app root with
forward slashes. `message` is one line, at most 300 characters, with no absolute path. Order:
file, line, column, rule, code, message (code-unit order).

## Rules table row

`{ rule, part?, result, checks[], spec?, note? }`: one row per rule 1 to 12, two rows for rule 3
(type level; graph half). The rows are built from the app's list: a rule an entry names takes its
result from those checks; a `notBuilt` entry gives a `not-built` row with its spec. `result` is `passed`, `failed`, `could-not-run` or `not-built`. Rule 8's
row carries the note that the known gaps are closed by spec 005b.

## Evidence report

Deterministic part: `schema`, `command`, `ok`, `result`, `target`, `versions` (toolkit, template,
check list schema, tools), `fingerprint` (algorithm, file count, sha256, unchanged during run),
`summary`, `rules[]`, `checks[]`. Run section (`run`): start time, duration, platform, per-check
durations and output tails. The Markdown summary has the same split under the heading
"Run details".

Overall result: passed only when no check failed or could not run and the fingerprint is the same
before and after the run.

## Fingerprint

For every file under the app root that the root `.gitignore` does not ignore (always leaving out
`.git/` and `.codebase/`): one line "sha256 of the bytes, two spaces, path".
Lines sorted by path; the fingerprint is the sha256 of those lines. A reviewer can reproduce it
with `sha256sum`.

## Seeded violation (test data, in the toolkit's end-to-end tests)

`{ id, rule, check, files to write, expected rule label, expected file }`. Built at run time from
pieces where the text itself would trip a check in the toolkit (ignore markers, the security
pattern). The catalog is `contracts/seeded-violations.md`.

## Exception entry (check configuration)

An exception entry is a configuration block in the app's `eslint.config.js` that switches a named
rule off for named files, with a reason comment (this is the "exception entry" spec 005b builds
on); scan exclusions live in `.jscpd.json` and the root
`.semgrepignore`. Inline comments and nested ignore files are violations (FR-017).
