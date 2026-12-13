# Contract: `codebase new`

Covers FR-001 to FR-007, User Story 5 and SC-004, SC-007. This contract does not depend on D1,
D2 or D5.

## Synopsis

```text
codebase new <app> --profile <profile> [--json]
```

Until the toolkit is published (out of v1), run it as
`node <toolkit>/packages/cli/src/main.ts new <app> --profile web-business [--json]`, from the folder
where the app should be created. There is no `pnpm codebase` script: run through pnpm, the working
folder would be the toolkit.

| Argument | Required | Rule |
| --- | --- | --- |
| `<app>` | yes | See App name rules in [data-model.md](../data-model.md). It becomes the folder name `./<app>`. |
| `--profile` | yes | Must be `web-business`. |
| `--json` | no | Prints exactly one JSON document to stdout. Human text goes to stderr only. |
| `--help` | no | Prints usage and exits 0. Never combined with other work. |

Unknown options, extra positional arguments and a missing `<app>` are usage errors. The command
never reads stdin and never prompts.

## Behaviour

1. Validate arguments, the app name, the profile, and that `./<app>` does not exist or is an empty
   folder. Nothing is written before all checks pass.
2. Copy `templates/web-business/` into a sibling temporary folder. Substitute `__APP_NAME__` and
   `__APP_TITLE__` in the files that `template.json` lists. Write text files with LF endings.
3. Rename the temporary folder to `./<app>` in one step. If `./<app>` exists as an empty folder,
   remove it just before the rename.
4. On any failure or signal, remove the temporary folder. `./<app>` is never partly written.
5. Make no network call, install nothing and start no process. This holds for `codebase new`. A
   later command, `codebase verify` (spec 005), starts the app's own check commands; its code is
   loaded only when that command runs (owner-approved change, 2026-12-09; spec 005 FR-024).

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Shell created (or `--help`) |
| 2 | Usage error: missing or unknown argument or option |
| 3 | Invalid input: bad app name, unknown profile |
| 4 | Target error: target exists and is not empty, or is not writable |
| 1 | Unexpected internal error |

## JSON output (`--json`)

Success:

```json
{
  "ok": true,
  "command": "new",
  "app": "acme-portal",
  "path": "acme-portal",
  "profile": "web-business",
  "versions": { "toolkit": "0.1.0", "template": "1", "designSystem": "0.1.0" },
  "files": ["README.md", "package.json", "..."]
}
```

`path` is relative to the current folder, so the output is identical across machines. `files` are
POSIX-style relative paths, sorted by code unit.

Failure:

```json
{
  "ok": false,
  "command": "new",
  "error": { "code": "INVALID_APP_NAME", "message": "…", "rule": "…" }
}
```

| `error.code` | Exit |
| --- | --- |
| `USAGE` | 2 |
| `INVALID_APP_NAME` | 3 |
| `UNKNOWN_PROFILE` | 3 |
| `MISSING_PROFILE` | 2 |
| `TARGET_NOT_EMPTY` | 4 |
| `TARGET_NOT_WRITABLE` | 4 |
| `INTERNAL` | 1 |

## Determinism

The same `<app>`, `--profile` and toolkit version give byte-identical trees on Windows and Linux.
No generated file contains a timestamp, a host or user name, an absolute path or a random value.
The JSON output is also identical across runs. The test generates twice, on Windows and in WSL,
and compares SHA-256 hashes of every file.
