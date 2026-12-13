# Contract: `codebase verify`

Extends the CLI contract of 003 (`specs/003-app-shell-workspace/contracts/cli-new.md`). The rule
there that the CLI starts no process holds for `codebase new` only; `verify` starts the app's
check commands.

## Usage

```text
codebase verify [--json] [--help]
```

Run in the root folder of a generated app (a folder with `codebase.checks.json`). No positional
arguments. Non-interactive: it never prompts and reads nothing from standard input.

## Behaviour

1. Remove `.codebase/verify-report.json` and `.codebase/verify-report.md` (every call except
   `--help`, before arguments are checked), so no path leaves an old report.
2. Parse arguments. `--affected` and `--drift` are usage errors that name the spec adding them
   (012 and 010).
3. Find and validate the check list (`contracts/check-list.md`). No list, an app from template
   version 1 to 3, or an invalid list is a target error; nothing is written.
4. Fingerprint the files, read tool versions, run every entry in list order, then the `always`
   entries, fingerprint again.
5. Write both report files (temporary name, then rename), print, exit.

Each entry is started without a shell, in its working folder, with its timeout. A failure never
stops the run (FR-003). An entry is "could not run" without being started when one of its `needs`
did not pass or one of its `tools` is missing or at the wrong version. Cleanup entries always run
when their tool exists. Progress goes to standard error, one line per check.

On interrupt (Ctrl-C or a termination signal) verify stops the running tool and its children,
skips the rest, still runs the cleanup entries, writes no report and exits 5.

## Result of one check

| Situation | Result |
| --- | --- |
| exit 0, no failing finding | passed |
| exit non-zero, at least one failing finding read | failed |
| exit non-zero, nothing readable from the tool's output | could not run |
| exit 0 with failing findings | could not run (the app's CI would pass on it) |
| tool not found, wrong version, timeout, blocked by `needs`, stopped by a signal verify did not send | could not run, exit status null |

Overall: passed only when no check failed or could not run and the files' fingerprint is unchanged
during the run.

## Exit statuses

| Status | Meaning |
| --- | --- |
| 0 | every check passed (or `--help`) |
| 1 | internal error |
| 2 | usage error (unknown option, a positional argument, `--affected`, `--drift`) |
| 4 | target error: `NOT_A_TARGET` (no check list here), `TEMPLATE_TOO_OLD` (an app from template version 1 to 3), `INVALID_CHECK_LIST` |
| 5 | at least one check failed or could not run, the files changed during the run, or the run was interrupted |

Status 3 keeps its 003 meaning (invalid input) and is not used by `verify`.

## Output

- Without `--json`: a short summary on standard output (overall result, one line per check, the
  findings with rule, file and line, the report paths).
- With `--json`: exactly one line on standard output on every path: the report
  (`contracts/evidence-report.md`), or `{ "ok": false, "command": "verify", "error": { "code",
  "message" } }` for statuses 1, 2 and 4 and for an interrupt (`INTERRUPTED`). Everything else goes
  to standard error.
- Report files: `.codebase/verify-report.json` and `.codebase/verify-report.md`.

## Refusing older apps

A folder without `codebase.checks.json` that has the files every template version guarantees
(`scripts/ci.sh`, a `ci:local` script, `vendor/design-system/`) gets `TEMPLATE_TOO_OLD` with the
message that verify needs template version 4 or newer and that older apps are not upgraded in v1.
Any other folder gets `NOT_A_TARGET`.

## Determinism

Two runs on unchanged files give reports that are identical outside the run section, on the same
machine and between Windows and Linux for the same tool results.
