# Contract: `joist profiles`

Extends the CLI contract of 003 (`specs/003-app-shell-workspace/contracts/cli-new.md`).

## Usage

```text
joist profiles [--json] [--help]
```

Lists the profiles `joist new --profile` accepts. Reads nothing, writes nothing, starts no process,
never reads standard input. Runs in any folder.

## Output

- `--json`: exactly one line on standard output:
  `{"ok":true,"command":"profiles","profiles":["web-business"]}`. The order is the CLI's list order.
- Without `--json`: one id per line.
- `--help`: the CLI usage, exit 0.
- A positional argument or an unknown option: `USAGE`, exit 2; with `--json` the error document
  `{ "ok": false, "command": "profiles", "error": { "code": "USAGE", "message" } }`.

## Exit statuses

0 listed (or `--help`); 2 usage error.

## Determinism

The same output on every run and every system for the same toolkit checkout.

## Usage text

The CLI usage gains one line for `profiles`; nothing else in it changes.
