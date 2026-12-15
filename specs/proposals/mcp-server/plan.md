# Plan (draft): MCP Server Wrapping the `joist` CLI

**Status: Proposal (post-v1 backlog, not started; needs owner approval and G4 before planning)**

This is a short technical approach for discussion, not a `/speckit-plan` output. It has no tasks
and no Constitution Check sign-off; both come after G4, if the owner accepts the proposal.

**Spec**: [spec.md](spec.md)

## Technical Approach

- **Where**: a new package `packages/mcp` next to `packages/cli`, private like the CLI, run as
  `node <toolkit>/packages/mcp/src/main.ts` (same start style as `joist`, `docs/cli.md`).
- **Protocol**: MCP over stdio, JSON-RPC 2.0, one message per line. The server handles
  `initialize`, `tools/list`, `tools/call`, `resources/list`, `resources/read`,
  `notifications/cancelled`, progress notifications and `roots/list`. One MCP protocol revision is
  pinned and reported (FR-021); which one is decided at planning time.
- **Calling the CLI**: `child_process.spawn(process.execPath, [cliMain, ...args, '--json'], { cwd,
  shell: false })`. stdout is parsed as exactly one JSON document; stderr lines starting with `• `
  become progress notifications; everything else on stderr goes to the server's own stderr. The
  exit status decides error vs result (FR-003). The CLI's location is resolved relative to the
  server's own file, so server and CLI always come from the same toolkit checkout.
- **Cancellation**: an `AbortController` per call. On cancel or client disconnect, the server
  interrupts the child: SIGINT on macOS and Linux (the CLI already handles it, `verify.ts`); on
  Windows, where a signal always ends the child abruptly, a different mechanism is needed (Risk R2).
- **Schemas**: output schemas are JSON Schema documents derived from the spec 003 and 005
  contracts and checked against real CLI output in tests (SC-003). No schema library.
- **Roots**: on `initialize`, if the client supports roots, the server asks for them and refreshes
  on `roots/list_changed`; otherwise the start folder is the only root. Paths are compared after
  `realpath`, case-insensitively on Windows and macOS default volumes.
- **Tests** (Vitest, like the rest of the repository):
  - Unit: message framing, error mapping for every CLI error code (SC-001), root checks (SC-004),
    progress forwarding, with a fake CLI script as the child.
  - Protocol: a small in-test client drives the real server over pipes through each user story.
  - Contract: real `joist new --json` and `joist verify --json` output validated against the
    output schemas (SC-002, SC-003).
  - End-to-end (Linux with Docker, like `pnpm test:e2e`): `verify` on a fresh app and on seeded
    violations; cancellation leaves no process and no report (SC-005).
  - Clients: a manual run per client in the matrix, recorded in `evidence.md` (SC-007).

## Options Considered

### A. Transport

| Option | For | Against |
| --- | --- | --- |
| **stdio (recommended)** | Every major client supports it; local only; no port, no auth, nothing listening; matches "toolkit, not runtime" | One client process per server; no sharing across machines |
| Streamable HTTP | Remote agents; one server for many clients | Needs authentication, origin checks and a listening port; turns the toolkit into a service; conflicts with "Out of v1: hosted" |

Recommendation: stdio only (FR-017). HTTP can be its own proposal if a real consumer appears.

### B. Protocol implementation

| Option | For | Against |
| --- | --- | --- |
| **Node standard library only (recommended)** | Same rule as the CLI (spec 003 research R6); no supply-chain surface; the subset needed (four tools, three resources, progress, cancel, roots) is small | The server must track protocol revisions itself; more tests to write |
| Official MCP TypeScript SDK | Protocol details and revisions handled upstream; less code | A runtime dependency (and its own dependencies, including a schema library) in a toolkit whose CLI has none; version churn; needs owner approval and a lockfile entry |

Recommendation: standard library, with the protocol subset tested against at least two real
clients. Revisit if keeping up with protocol revisions costs more than the owner accepts (Q1).

### C. How the server reaches the CLI

| Option | For | Against |
| --- | --- | --- |
| **Child process per call (recommended)** | Literal reading of constitution VI; same isolation, exit status and signal handling as a person running the CLI; a crash in a check cannot take down the server | Process start cost per call (not measured) |
| Import `run()` from `main.ts` in-process | No process start; direct `AbortSignal` support (`Io.signal` exists) | `createShell` and `verify` install process-wide SIGINT/SIGTERM handlers and `new` may call `process.exit`; a long-lived server shares that state; arguably bypasses the CLI's process contract |

Recommendation: child process. The in-process `Io` seam stays for the CLI's own tests.

### D. Profile list and last report

| Option | For | Against |
| --- | --- | --- |
| **Add `joist profiles --json` (recommended)** | Keeps "wrap, don't bypass"; useful to humans too | A CLI change, needs its own small spec |
| Server imports `PROFILE_IDS` | No CLI change | Bypasses the CLI |
| **Server reads `.joist/verify-report.json` (recommended, Q2)** | The file is a documented CLI output with a versioned schema; no new command | Reads a file directly rather than through a command |
| Add `joist report --json` | Strictest reading of "wrap" | A command that only prints a file |

### E. Consent for writing tools

| Option | For | Against |
| --- | --- | --- |
| **Annotations + roots + read-only mode (recommended)** | Works with every client; the client's own permission prompt stays in charge; the server never claims consent | Depends on how each client treats annotations |
| Also ask through MCP elicitation before `new` | An explicit question even in clients that auto-approve | Not every client supports it; a second prompt where the client already asked; needs a fallback |

Recommendation: the first, with elicitation as an owner decision (Q3).

## Risks

- **R1 – Scope before proof.** Building this before G4 breaks constitution VIII. Mitigation: this
  stays a proposal until the post-v1 revision orders it.
- **R2 – Cancellation on Windows.** On Windows, Node's `kill()` always ends a child abruptly, so the
  CLI's interrupt handler never runs, and killing the child may leave the check processes it started (pnpm, Docker Compose, test runners) running, and
  the CLI's own cleanup would not run. Mitigation options: a small stdin or IPC "interrupt" message
  the CLI listens for (a CLI change; the CLI is non-interactive today and never reads stdin), or
  killing the whole process tree. Needs a spike; SC-005 depends on it.
- **R3 – Client timeouts.** Verify runs for minutes (spec 005 sets a target of 5 minutes or less;
  real durations are not measured for agent use). Clients may time out a tool call first. Whether
  progress notifications reset those timeouts differs by client and is not verified (Q4, Q5).
- **R4 – One run per machine.** The fixed container port (spec 005 FR-023) means two agents on one
  machine cannot verify at the same time. The server refuses the second run (FR-015); it cannot fix
  the limit.
- **R5 – Protocol drift.** MCP revisions change. With option B (standard library) the server must
  follow them by hand. Mitigation: pin one revision, test against real clients, record the versions.
- **R6 – Untrusted content.** Findings and output tails come from the checked code; a malicious
  repository could put instructions in them. The server returns them only as data, but the client
  model still reads them. This is not fully solvable in the server; it is documented.
- **R7 – Contract coupling.** The server's schemas copy the CLI contracts. Mitigation: contract
  tests on real CLI output (SC-003).
- **R8 – Unmeasured value.** It is not known that agents do better with the server than with the
  shell. Mitigation: SC-008, a benchmark run before claims (constitution VII).

## Open Questions for the Owner

1. **Q1 – Dependency**: standard library only (option B, recommended), or approve the official MCP
   SDK as the first runtime dependency of a toolkit package?
2. **Q2 – Last report**: may the server read `.joist/verify-report.json` directly, or should the
   CLI get `joist report --json` first?
3. **Q3 – Consent defaults**: should the server start read-only by default, with `new` and `verify`
   enabled by a start flag? Should `new` also ask through elicitation where the client supports it?
4. **Q4 – Durations**: how long does `verify` take on the machines agents use, and how long do the
   target clients wait for a tool call? Both need measuring before deciding whether `verify` must
   return early and report through a resource instead of one long call.
5. **Q5 – Client matrix**: which clients and versions must pass SC-007 (for example Claude Code,
   Codex, one more)? Which of them support roots, cancellation, progress and elicitation needs
   checking, not assuming.
6. **Q6 – Windows and macOS CI**: CI runs on Linux only today. Add macOS and Windows runners for
   the server's unit and protocol tests, or accept manual runs recorded in evidence?
7. **Q7 – Order**: keep the roadmap order (upgrade engine first), or move this ahead once G4
   passes? And should it wait for `joist plan`, `apply` and `graph context` so the first version
   covers the full agent workflow?
8. **Q8 – Benchmark**: is a benchmark comparison (SC-008) a condition for shipping, or only for
   claims?
9. **Q9 – Size**: not estimated. The roadmap's size scale applies once the post-v1 revision lists
   it; logged hours decide, as for v1 specs.
