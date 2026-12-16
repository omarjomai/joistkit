# Contract: the CLI's interrupt channel

Applies to `joist` started as a child process with a Node.js IPC channel (for example
`spawn(process.execPath, [main.ts, ...], { stdio: [..., 'ipc'] })`). A person's terminal never has
one, so nothing changes for a person.

## Behaviour

- On start, when the channel exists, the CLI listens for messages and for the channel closing, and
  unreferences the channel so it never keeps the CLI running after its work is done.
- The message `"interrupt"` (a JSON string) interrupts the running command the way Ctrl-C does:
  for `verify`, the running check and its children are stopped, the rest is skipped, the cleanup
  entries still run, no report is written, the exit status is 5 and `--json` prints
  `{ "ok": false, "command": "verify", "error": { "code": "INTERRUPTED", ... } }`.
- The channel closing (the wrapper exited or disconnected) has the same effect.
- Any other message is ignored.
- `new` and `profiles` do not react (`new` already creates its folder in one rename and cleans its
  temporary folder on a signal; `profiles` does no work worth stopping).
- The CLI still never reads standard input and stays non-interactive (constitution VI).

## Measured (research R4)

Windows 11, Node.js 24.21.0, a scratch child with this handler: interrupt message → stopped after
271 ms of a 5 s wait (sent at 300 ms parent time); disconnect → 280 ms. A wrapper must wait for the
child's `exit` event and the end of its output, not `close`, after a disconnect.
