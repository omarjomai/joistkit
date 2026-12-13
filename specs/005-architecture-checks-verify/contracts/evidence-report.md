# Contract: evidence report, format v1

Written by `codebase verify` as `.codebase/verify-report.json` (data) and
`.codebase/verify-report.md` (readable summary). `--json` prints the data form on standard output.

## Data form (`schema: "codebase-verify-report/1"`), keys in this order

| Key | Content |
| --- | --- |
| `schema`, `command` | `"codebase-verify-report/1"`, `"verify"` |
| `ok`, `result` | `true`/`false`; `"passed"` or `"failed"` |
| `target` | `{ kind, name, profile }`: `kind` and `profile` from the check list, `name` from the `name` field of the app's root `package.json` |
| `versions` | `{ toolkit, template, checkList, tools: { <name>: version or null } }`, tool names sorted |
| `fingerprint` | `{ algorithm: "sha256-list", files, sha256, unchangedDuringRun }` |
| `summary` | `{ passed, failed, couldNotRun, notBuilt, findings, notes }` (counts) |
| `rules[]` | one row per rule 1 to 12 (rule 3 has two rows: type level, graph half): `{ rule, part?, result, checks[], spec?, note? }` with `result` one of `passed`, `failed`, `could-not-run`, `not-built` |
| `checks[]` | in list order: `{ id, title, rules, command, cwd, exitStatus, result, reason?, findings[], notes[] }`; `command` is the exact command line run, with verify's report arguments |
| `run` | the only part that changes between runs: `{ startedAt, durationMs, platform, checks: { <id>: { durationMs, outputTail? } } }` |

A finding is `{ rule, code, file, line, column?, message }`.

## Determinism rules (FR-021)

- Paths are relative to the app root, with forward slashes.
- Messages are cut to their first line and 300 characters; the absolute root is replaced by `.`.
- Findings are sorted by file, line, column, rule, code, message, in code-unit order.
- Checks stay in list order; tool names are sorted.
- No absolute path, user name, host name, date or duration appears outside `run`.
- Tool report fields that vary (detection dates, timings) are never copied outside `run`.

## Readable form

Markdown with, in order: the overall result and target; the fingerprint; the rules table (rule,
result, checked by, owning spec for "not built yet"); the checks table (step, id, command, exit
status, result); the findings grouped by check (rule, file:line, message); the not-failing notes;
then the heading `## Run details` with the date, durations and output tails. Everything above that
heading is identical for two runs on unchanged files.

## What it holds from the bootstrap evidence report

For every check: the exact command, its exit status and, in the run section, the date. Typecheck,
tests, the security scan (no high-severity finding) and duplication are separate checks, so a
verify report is a superset of the bootstrap report for an app.

## Rules table in template version 4

| Rule | Result comes from | Not built yet |
| --- | --- | --- |
| 1 | `boundaries` | |
| 2 | | spec 011 |
| 3 (type level) | `typecheck-api`, `app-loads` | |
| 3 (graph half) | | spec 011 |
| 4 | | spec 005b |
| 5 | `generated-current`, `lint`, `boundaries` | |
| 6 | `lint`, `boundaries` | |
| 7 | `boundaries` | |
| 8 | `lint` (note: known gaps are closed by spec 005b) | |
| 9 | `duplication` | |
| 10 | `security` | |
| 11 | | spec 005b |
| 12 | | spec 010 |

A rule's result is `failed` if any of its checks has a failing finding for it, `could-not-run` if
any of its checks could not run (and none failed for it), else `passed`. The home-location checks
are listed as a "not built yet" entry (spec 005b) below the table.
