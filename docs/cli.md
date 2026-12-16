# CLI reference

The CLI is `packages/cli/src/main.ts`. It uses only the Node.js standard library. Run it with
Node.js 24 or newer:

```bash
node <path-to-joistkit>/packages/cli/src/main.ts <command>
```

This page writes `joist` for that command (see [Getting started](getting-started.md) for an alias).
Do not run it through `pnpm` from the Joistkit folder: the working folder would be the toolkit, not
your app.

## `joist new`

```bash
joist new <app> --profile web-business [--json]
```

Creates an app shell in a new folder `<app>` in the current folder. Works offline and installs
nothing.

| Option | Meaning |
| --- | --- |
| `<app>` | folder and app name: lowercase letters, digits and single dashes |
| `--profile web-business` | required; the only profile in v1 |
| `--json` | print exactly one JSON document: the path, the versions and every file written |
| `--help` | print the usage |

Exit status: 0 done, 2 usage error, 3 invalid name or profile, 4 the target folder exists and is
not empty or cannot be written, 1 internal error.

## `joist verify`

```bash
joist verify [--json]
```

Run it in the root folder of an app. It runs every check of the app's `joist.checks.json`, keeps
going after a failure, and writes `.joist/verify-report.json` and `.joist/verify-report.md`. An
interrupted run (Ctrl-C) writes no report. The app must come from template version 4 or newer.

| Option | Meaning |
| --- | --- |
| `--json` | print exactly one JSON document: the report, or an error |
| `--help` | print the usage |

Exit status: 0 every check passed; 5 a check failed or could not run, the files changed during the
run, or the run was interrupted; 2 usage error; 4 this folder is not an app, its check list is
invalid, or its template is older than version 4; 1 internal error.

The security check reads `config/semgrep-rules.yml`, which the app downloads once with
`pnpm security:rules`; without it, that check fails and says so.

It needs the tools the check list names (Node.js, pnpm, Docker with Compose v2, Semgrep). A missing
tool makes its checks "could not run", and the report names the tool.

## `joist profiles`

```bash
joist profiles [--json]
```

Lists the profiles `joist new --profile` accepts, one per line. Reads and writes nothing; runs in
any folder.

| Option | Meaning |
| --- | --- |
| `--json` | print exactly one JSON document: `{"ok":true,"command":"profiles","profiles":["web-business"]}` |
| `--help` | print the usage |

Exit status: 0 done, 2 usage error (an argument or an unknown option).

## Started by another program

A program that wraps the CLI, such as the MCP server ([MCP server](mcp.md)), may start it with a
Node.js IPC channel. The message `"interrupt"` on that channel, or the channel closing, interrupts a
running `joist verify` exactly as Ctrl-C does: the cleanup entries still run, no report is written,
and the exit status is 5. A terminal has no such channel, and the CLI never reads standard input.

## Coming later

The v1 roadmap adds `joist plan` and `joist apply` (install modules), `joist graph` (the code graph),
`joist verify --affected` and `joist verify --drift`. They do not exist yet.
