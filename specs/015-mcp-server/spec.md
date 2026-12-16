# Feature Specification: MCP Server Wrapping the `joist` CLI

**Feature Branch**: `015-mcp-server` (no branch created; the work stays uncommitted for the owner)

**Created**: 2026-12-15

**Status**: In progress (specified, planned, tasked and implemented test-first on 2026-12-15;
39 of 45 tasks done, the 6 left are owner tasks: see `tasks.md` and `evidence.md`). **Started before G4 by owner decision 2026-12-15** (exception to
constitution VIII and to the roadmap's Post-v1 Backlog, which say the MCP server waits for Gate G4
and app #2; see "Gate Exception" below). Size estimate: S (see "Size").

**Input**: Owner request of 2026-12-15: build the MCP server that wraps the `joist` CLI, spec, plan,
tasks, then implementation test-first. The input is the draft proposal on the branch
`duet/mcp-spec` (`specs/proposals/mcp-server/spec.md` and `plan.md`), with the owner's answers to
its nine open questions (recorded under "Clarifications").

**Sources**:
- Roadmap `specs/001-v1-roadmap/spec.md`: Post-v1 Backlog ("MCP server wrapping the CLI", second in
  order, "not startable before G4 passes"), catalog entry 012 ("Out: MCP server (post-v1)"), the
  size scale (S ≤ 1 week, M 1–2 weeks). The catalog reserves 002–014; it has no number for this
  server, so this spec takes the next free number, 015.
- `.specify/memory/constitution.md` v1.4.0: Principle VI ("Any later interface (e.g. an MCP server)
  MUST wrap the CLI, not bypass it"; non-interactive, `--json`, deterministic outside the run
  section), VII (claims are measured), VIII (the MCP server waits until app #2 has proven reuse; no
  speculative features), "Out of v1" (MCP server), "Phase gates" (post-v1 order).
- The CLI on `main` on 2026-12-15: `packages/cli/src/main.ts`, `new.ts`, `verify.ts`,
  `run-checks.ts`, `report.ts`, `profiles.ts`; `docs/cli.md`.
- Contracts this server relies on: `specs/003-app-shell-workspace/contracts/cli-new.md`,
  `specs/005-architecture-checks-verify/contracts/cli-verify.md` and `contracts/evidence-report.md`.

## Gate Exception

- **Started before G4 by owner decision 2026-12-15.** The constitution (VIII, "Out of v1") and the
  roadmap (Post-v1 Backlog, FR-004) say the MCP server waits until Gate G4 passes and app #2 has
  proven reuse. The owner starts it now, before G4 and before the upgrade engine (owner answer Q7).
- This spec does not edit the constitution or the roadmap. The changes they would need are written
  as proposals in "Proposed Changes Outside This Spec" (P3, P4) for the owner to apply or reject.

## Clarifications

### Session 2026-12-15 (owner answers to the proposal's questions)

- Q1: Dependency? → A: Node.js standard library only, no MCP SDK (same rule as the CLI).
- Q2: May the server read `.joist/verify-report.json`? → A: yes; it is a documented, versioned CLI
  output (`joist-verify-report/1`).
- Q3: Consent? → A: tool annotations plus workspace roots; writing tools are marked as writing; a
  read-only mode exists. **Safest default chosen: read-only.** Without a start flag the server lists
  only `list_profiles` and `read_report`; `verify` and `new` are listed only when the server is
  started with `--allow-writes`. No MCP elicitation.
- Q4: Durations? → A: not known. They are measured during implementation and recorded in
  `evidence.md`; no number is invented here.
- Q5: Clients? → A: tested with an in-repository test MCP client over stdio; checks with real clients
  (Claude Code and others) are owner tasks.
- Q6: CI? → A: CI stays Linux only; a Windows run of the unit tests on the owner's laptop is
  recorded as evidence.
- Q7: Order? → A: now, before G4 and before the upgrade engine (Gate Exception).
- Q8: Benchmark? → A: a benchmark comparison is not a shipping condition; it is still required
  before any claim that agents do better through the server (constitution VII).
- Q9: Size? → A: estimated by the agent on the roadmap's scale: S (see "Size").

### Open questions (assumed answers; work continues with the recommended option)

1. **How is a running `verify` interrupted?** [NEEDS CLARIFICATION: interrupt mechanism — assumed A]
   - **A (recommended)**: the CLI accepts an "interrupt" message on an inter-process channel that
     only a wrapper can open (never standard input), and treats the channel closing as an
     interrupt too. Same behaviour on Windows, macOS and Linux; the CLI's own interrupt path runs
     (cleanup entries, no report). A small CLI change.
   - B: the server kills the CLI's process tree. No CLI change, but the cleanup entries never run
     and containers can stay up.
   - C: an interrupt signal on macOS and Linux, a tree kill on Windows. Two behaviours to test.
2. **One `verify` at a time: per server or per machine?** [NEEDS CLARIFICATION: concurrency scope — assumed A]
   - **A (recommended)**: the server refuses a second `verify` while one of its own runs is going
     (`BUSY`). Runs from another server or a person's terminal are not seen; they fail as the CLI
     fails today (spec 005, one run per machine on a fixed port).
   - B: a machine-wide lock file shared by every server. More code, stale-lock handling.
   - C: no guard; the second run fails inside the CLI.
3. **Where does the profile list come from?** [NEEDS CLARIFICATION: profile source — assumed A]
   - **A (recommended)**: this spec adds `joist profiles [--json]` to the CLI, test-first, and the
     server wraps it.
   - B: a separate CLI spec adds the command first; this server waits.
   - C: the server imports the list from the CLI's source (bypasses the CLI, constitution VI).

## User Scenarios & Testing *(mandatory)*

There are three kinds of user:
- **Coding agents** working in a Joistkit app through an MCP client. They need to run verify, read
  what failed, list profiles and create an app.
- The **person running the agent**, who decides whether the agent may write files and run the app's
  checks on their machine.
- The **project owner**, who reviews an agent's result by its evidence report (constitution V).

### User Story 1 - Run verify and read findings as data (Priority: P1)

An agent has changed a Joistkit app and calls the `verify` tool. The server runs `joist verify
--json` in the app's root folder, forwards the progress lines while the checks run, and returns the
evidence report as structured data: the result, the summary counts, the rule rows and every finding
with rule, file, line and message. The agent fixes the findings and calls `verify` again until the
result is `passed`.

**Why this priority**: The constitution forbids reporting done without a green verify. This is the
call an agent makes on every task.

**Independent Test**: Start the server with `--allow-writes` and one workspace root holding a stub
app (the CLI's own test stub). Call `verify` from the in-repository test client. The structured
result equals the `.joist/verify-report.json` the CLI wrote, and both report files exist.

**Acceptance Scenarios**:

1. **Given** an app whose checks all pass, **When** the agent calls `verify`, **Then** the result is
   not an error and its structured content is the CLI's report with `ok: true`.
2. **Given** an app with a failing check, **When** the agent calls `verify`, **Then** the result is
   marked as an error, still carries the full report, and each finding has the rule, the file
   relative to the app root and the line exactly as in the CLI report.
3. **Given** a folder that is not a Joistkit app, **When** the agent calls `verify`, **Then** the
   result is an error carrying the CLI's code (`NOT_A_TARGET`) and message.
4. **Given** a run in progress, **When** the client cancels the request, **Then** the CLI run is
   interrupted, no report is left, no child process of the run keeps running, and the server sends
   no response for the cancelled request.
5. **Given** the server was started without `--allow-writes`, **When** the client lists the tools,
   **Then** `verify` is not listed, and a call to it is refused as an unknown tool.
6. **Given** a run in progress, **When** the agent calls `verify` again, **Then** the second call is
   refused with `BUSY` and the first run goes on.

---

### User Story 2 - Read the last evidence report without running anything (Priority: P1)

An agent or the person wants to see the last report, for example after a long run. They call
`read_report` or read the report resource. The server returns the JSON report already on disk and
its Markdown form, or says plainly that there is none. Nothing is written and no process starts.

**Why this priority**: Verify can take minutes; re-running it to see a result wastes that time. It
is also the safe entry point, available in the default read-only mode.

**Independent Test**: In a root holding a report written by the CLI, call `read_report`; the
structured content equals `.joist/verify-report.json`. Delete the file and call again; the result
says no report exists.

**Acceptance Scenarios**:

1. **Given** a report on disk, **When** the client calls `read_report`, **Then** it gets the JSON
   report as structured content and the Markdown report as text.
2. **Given** no report on disk, **When** the client calls `read_report`, **Then** it gets a
   `NO_REPORT` error that says to run verify, not an empty object.
3. **Given** a report whose `schema` is not `joist-verify-report/1`, **When** the client reads it,
   **Then** the result is an `UNKNOWN_REPORT_SCHEMA` error and the content is not reinterpreted.
4. **Given** a report with `fingerprint.unchangedDuringRun: false`, **When** it is read, **Then** the
   text says it is not a pass, as the CLI summary does.
5. **Given** a report on disk, **When** the client lists and reads resources, **Then** the JSON and
   Markdown reports of each workspace root are listed and read back unchanged.

---

### User Story 3 - List profiles (Priority: P2)

An agent asks which profiles it can pass to `new`. It calls `list_profiles` and gets the ids the
CLI accepts. In v1 that is exactly `web-business`.

**Why this priority**: Needed only before `new`; small and read-only; it keeps agents from guessing.

**Independent Test**: Call `list_profiles`; the result equals the `profiles` list printed by
`joist profiles --json`.

**Acceptance Scenarios**:

1. **Given** the toolkit on `main`, **When** the agent calls `list_profiles`, **Then** the result is
   `["web-business"]`.
2. **Given** a person runs `joist profiles --json`, **Then** it prints exactly one JSON document
   `{ "ok": true, "command": "profiles", "profiles": [...] }` and exits 0; without `--json` it
   prints one id per line.

---

### User Story 4 - Create an app shell inside the workspace (Priority: P2)

An agent is asked to start a new Joistkit app. It calls `list_profiles`, then `new` with an app name,
a profile and optionally a parent folder. The client shows the person that this tool writes files;
once allowed, the server runs `joist new <app> --profile <profile> --json` in that folder and
returns the CLI's result.

**Why this priority**: It happens once per app, and a person can run the CLI by hand for it.

**Independent Test**: With one workspace root and `--allow-writes`, call `new` with a valid name;
the result is the CLI's JSON output. Call it with a parent folder outside the root; the server
refuses with `OUTSIDE_ROOTS` and the CLI never starts.

**Acceptance Scenarios**:

1. **Given** a valid name and profile inside a workspace root, **When** the agent calls `new`,
   **Then** the result is the CLI's JSON output (`ok`, `app`, `path`, `profile`, `versions`,
   `files`).
2. **Given** an invalid name, **When** the agent calls `new`, **Then** the result is an error with
   code `INVALID_APP_NAME` and the rule the name broke, as the CLI reports it.
3. **Given** a parent folder outside every workspace root, **When** the agent calls `new`, **Then**
   the server refuses with `OUTSIDE_ROOTS` before starting the CLI.
4. **Given** any client, **When** it lists the tools, **Then** `new` is declared as writing (not
   read-only) and not destructive; the server never claims that a person approved.

---

### User Story 5 - Same behaviour on Windows, macOS and Linux (Priority: P3)

A person runs the server on any of the three operating systems the CLI supports. Paths in results
use forward slashes relative to the app root, as the report already does; cancellation interrupts
the run on each system.

**Why this priority**: The CLI and report are already the same on every system; the server must
not break that. CI is Linux only (owner answer Q6), so Windows is proven by a recorded local run and
macOS by an owner task.

**Independent Test**: Run the server's unit and protocol tests on Linux (CI) and on Windows (local,
recorded in `evidence.md`).

**Acceptance Scenarios**:

1. **Given** Windows, **When** the agent calls `verify`, **Then** findings show `apps/api/src/a.ts`,
   not `apps\api\src\a.ts`.
2. **Given** Windows, **When** the client cancels a run, **Then** the run stops, no report is left
   and no child of the run keeps running.

### Edge Cases

- **Two `verify` calls at once on one server**: the second is refused with `BUSY` (open question 2).
- **The client disconnects or the server is stopped during a run**: the CLI sees its channel close
  and interrupts the run as on a cancel; no run is left orphaned.
- **Long output**: the structured content carries the whole report; the text content carries a
  one-line summary (result, counts, and "not a pass" when the files changed during the run), plus
  the serialized JSON for clients that read text only.
- **Untrusted text in findings**: messages come from the code under check. The server returns them
  as data, never as tool descriptions, instructions or prompts.
- **App name that looks like a path** (`../x`, `C:\x`): the server passes it to the CLI unchanged;
  the CLI rejects it (`INVALID_APP_NAME`).
- **A path argument outside every root**, including through `..` or a symbolic link: refused with
  `OUTSIDE_ROOTS` after resolving the real path.
- **CLI output that is not exactly one JSON document**: an `INTERNAL` error naming the first line of
  the output, never a guessed result.
- **No roots declared by the client**: the folder the server was started in is the only root.
- **The CLI removes the old report at the start of every `verify` call** (spec 005), even one that
  ends in a usage or target error: after such a call `read_report` says there is no report. This is
  the CLI's documented behaviour and is not changed.
- **A cancel for `new`**: `new` is not interrupted (it creates the folder in one rename, all or
  nothing); the server drops the response.

## Requirements *(mandatory)*

### Functional Requirements

**Wrapping the CLI (constitution VI)**

- **FR-001**: Every tool that runs a command MUST run the `joist` CLI of the same toolkit checkout
  as a child process with `--json`, arguments passed as a list (no shell). The server MUST NOT import
  or reimplement CLI logic (name validation, template copy, check running, report building).
- **FR-002**: A successful tool's structured result MUST be the CLI's JSON output unchanged. The
  server MUST NOT add, drop or rename fields.
- **FR-003**: Every CLI error (`{ "ok": false, "error": { "code", "message", "rule"? } }`) MUST
  become a tool result marked as an error whose structured content is that JSON unchanged. A
  finished `verify` with exit 5 and a report MUST be a tool result marked as an error that carries
  the report. Neither is a protocol error. The one exception: `read_report` of a report whose `ok`
  is `false` is not marked as an error (reading worked; the report itself says it failed).
- **FR-004**: The server's own refusals (`OUTSIDE_ROOTS`, `BUSY`, `NO_REPORT`,
  `UNKNOWN_REPORT_SCHEMA`, `INVALID_ARGUMENTS`, and `INTERNAL` for unreadable CLI output) MUST use
  the CLI's error shape, with `command` naming the tool.

**The CLI addition (open question 3)**

- **FR-005**: The CLI MUST gain `joist profiles [--json] [--help]`: with `--json` it prints
  `{ "ok": true, "command": "profiles", "profiles": [ids] }` and exits 0; without, one id per line.
  It reads nothing and writes nothing. The existing commands' behaviour, exit statuses and output
  MUST NOT change; the usage text gains one line.
- **FR-006**: The CLI MUST accept an interrupt through an inter-process channel that a wrapper opens
  (open question 1): an `interrupt` message, or the channel closing, interrupts a running `verify`
  exactly as Ctrl-C does. Without such a channel nothing changes, and the CLI still never reads
  standard input.

**Tools and resources**

- **FR-007**: The server MUST expose these tools:

  | Tool | Runs | Writes | Listed |
  | --- | --- | --- | --- |
  | `list_profiles` | `joist profiles --json` | nothing | always |
  | `read_report` | nothing (reads the two report files) | nothing | always |
  | `verify` | `joist verify --json` in an app root | `.joist/verify-report.*`; runs the app's checks | only with `--allow-writes` |
  | `new` | `joist new <app> --profile <p> --json` in a parent folder | a new app folder | only with `--allow-writes` |

- **FR-008**: The server MUST list the two report files of each workspace root that has them as
  read-only resources (`application/json`, `text/markdown`) and serve them unchanged. Any other
  resource address is refused.
- **FR-009**: `read_report` and the JSON resource MUST check the report's `schema` field
  (`joist-verify-report/1`) and refuse another value with `UNKNOWN_REPORT_SCHEMA`.
- **FR-010**: Every tool MUST declare an input schema and an output schema. Output schemas MUST
  follow the CLI contracts (cli-new, cli-verify, evidence-report, and this spec's cli-profiles), and
  a test MUST check real CLI output against them, so that a contract change fails a test.
- **FR-011**: Paths in tool arguments are optional and relative to the first workspace root, or
  absolute. The default is the first root.

**Permissions and confirmation (owner answer Q3)**

- **FR-012**: The server MUST start in read-only mode by default: `verify` and `new` are not listed
  and a call to them is refused as an unknown tool. The start flag `--allow-writes` lists them.
- **FR-013**: Each tool MUST declare annotations: `list_profiles` and `read_report` read-only;
  `verify` and `new` not read-only and not destructive; `verify` reaching outside the server (it
  starts the app's checks, which may start containers). Annotations are hints; the server MUST NOT
  rely on them for safety.
- **FR-014**: Every path argument (the app root of `verify` and `read_report`, the parent folder of
  `new`) MUST resolve, after following symbolic links, inside a workspace root: the client's
  declared roots, or the folder the server was started in when the client declares none. Outside,
  the server refuses with `OUTSIDE_ROOTS` before any file is read or any process starts. The same
  holds for every file the server reads (the two report files): a report file, or a `.joist`
  folder, that is a link leading outside every root is refused (`read_report`) or not listed
  (resources).
- **FR-015**: The server MUST NOT ask for or record consent itself; it never claims a person
  approved.

**Long runs, progress, cancellation**

- **FR-016**: `verify` MUST forward each CLI progress line (standard error lines starting with `• `)
  as a progress notification when the client sent a progress token, and MUST NOT put them in the
  result.
- **FR-017**: A cancel, a client disconnect or the server's own shutdown MUST interrupt a running
  `verify` through FR-006, so no report is written and no check process is left running. The server
  MUST NOT send a response for a cancelled request.
- **FR-018**: The server MUST refuse a second `verify` with `BUSY` while one of its own runs is going
  (open question 2).

**Scope, transport, platform**

- **FR-019**: The server MUST cover only commands that exist when it is built. Later commands
  (`plan`, `apply`, `graph context`, `verify --affected`, `verify --drift`) are added by the spec
  that adds the command, never speculatively (constitution VIII).
- **FR-020**: The transport MUST be standard input and output only, started by the client as a local
  process. No network listener.
- **FR-021**: The server MUST run on Node.js 24 or newer on Windows, macOS and Linux with the Node.js
  standard library only (owner answer Q1).
- **FR-022**: The server MUST write only protocol messages to standard output and its own
  diagnostics to standard error, MUST NOT read the terminal, and MUST NOT read app files other than
  the two report files.
- **FR-023**: For the same inputs, the server's results MUST be the same outside the report's `run`
  section, as the CLI's are.
- **FR-024**: The server MUST report its name and the toolkit version in its handshake answer and
  speak one pinned protocol revision, recorded in the plan.

### Key Entities

- **Tool**: name, input schema, output schema (from a CLI contract), annotations, the CLI call it
  makes, whether it writes.
- **Report resource**: the address of one report file in one workspace root, its media type; read
  only.
- **Workspace root**: a folder the client declared, or the start folder; every path argument must
  resolve inside one.
- **Evidence report**: `joist-verify-report/1`, unchanged (spec 005 contract).
- **Run**: one running `verify`: its request, progress token, cancel state and CLI process.
- **Server mode**: read-only (default) or writes allowed (`--allow-writes`).

## Success Criteria *(mandatory)*

Each target is a yes/no or an exact match. Durations are measured and recorded, not targeted
(owner answer Q4).

### Measurable Outcomes

- **SC-001**: For 100% of the CLI's error codes, a test shows that the server turns that CLI error
  into an error result with the same code and message; every code a tool can reach with the real
  CLI (for example `NOT_A_TARGET`, `INVALID_APP_NAME`, `UNKNOWN_PROFILE`, `TARGET_NOT_EMPTY`,
  `USAGE`) is also driven through that tool.
- **SC-002**: For a passing and a failing app, the `verify` tool's structured result equals the
  report file the CLI wrote in the same run, byte for byte once both are serialized.
- **SC-003**: Changing a field in a CLI contract without changing the server makes at least one
  server test fail.
- **SC-004**: 0 tool calls with a path outside every workspace root start the CLI or read a file.
- **SC-005**: After a cancelled `verify`, 0 child processes of the run remain and no report file
  exists, on Linux (CI) and Windows (recorded local run); macOS is an owner task.
- **SC-006**: The server and the CLI change add 0 runtime and 0 development dependencies.
- **SC-007**: In the default mode, 0 writing tools are listed and 0 calls to them reach the CLI.
- **SC-008**: Each real client the owner names lists the tools and completes the User Story 1 flow,
  recorded in `evidence.md` with the client version (owner task).
- **SC-009**: The time from a tool call to its result is measured for `list_profiles`, `read_report`
  and a stub `verify` on the development machine and recorded in `evidence.md`; a real-app `verify`
  duration is an owner task. No claim of speed is made from these numbers.

## Size

S (≤ 1 week on the roadmap's scale), estimated at 4 to 5 engineer-days: the CLI addition (0.5),
the protocol core and test client (1.5), the four tools, resources and root checks (1.5), the
cancellation path and its tests on two systems (1), docs and evidence (0.5). Logged hours decide, as
for the v1 specs.

## Out of Scope

- A network transport, remote hosting, authentication and multi-user use.
- Any tool that bypasses the CLI: editing app files, reading source code, running single checks,
  running a shell command.
- Commands that do not exist yet (FR-019).
- MCP prompts, sampling, elicitation and agent workflow guidance.
- Publishing the server to a package registry or an MCP registry.
- Client configuration files committed to the app template.
- Any change to the CLI's existing behaviour, exit statuses or report format beyond FR-005 and
  FR-006.
- A benchmark comparison as a shipping condition (owner answer Q8).

## Proposed Changes Outside This Spec

These are proposals only; this spec does not apply them.

- **P1 – `docs/cli.md` and `docs/mcp.md`**: document `joist profiles` and the interrupt channel,
  and write a short user page for the server (applied as part of this spec, because the docs must
  describe what ships; listed here so the owner sees it).
- **P2 – CI**: none now (owner answer Q6). A later Windows and macOS runner for the server's tests is
  a separate decision.
- **P3 – roadmap** (`specs/001-v1-roadmap/spec.md`, not edited): add catalog entry
  "015 – mcp-server · post-v1 (started before G4 by owner decision 2026-12-15) · S"; a Traceability
  row "MCP server wrapping the CLI → 015"; a Revision Log row recording the exception to FR-004 and
  to the Post-v1 Backlog order (before the upgrade engine).
- **P4 – constitution** (`.specify/memory/constitution.md`, not edited): either a MINOR amendment
  that lets the MCP server start before app #2 (VIII, "Out of v1", "Phase gates" post-v1 order), or
  a recorded one-off owner exception in its Sync Impact Report follow-ups. Until one is applied, this
  spec runs as a recorded exception.

## Assumptions

- The CLI contracts of specs 003 and 005 stay as they are on 2026-12-15.
- The clients the owner cares about support stdio servers, structured tool output and the pinned
  protocol revision. Which ones support roots, progress and cancellation is checked in the owner's
  client run (SC-008), not assumed.
- The server and the agent run on the same machine as the app.
- The server is started from a toolkit checkout (`node <toolkit>/packages/mcp/src/main.ts`), like
  the CLI; it is not published.
