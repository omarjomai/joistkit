# Feature Specification: MCP Server Wrapping the `joist` CLI

**Status: Proposal (post-v1 backlog, not started; needs owner approval and G4 before planning)**

**Why this helps Joistkit users**

1. Coding agents (Claude Code, Codex, any MCP client) get `joist new`, `joist verify` and the profile list as typed tools instead of shell commands they have to quote, run and parse.
2. The verify evidence report arrives as structured data (rules, checks, findings with file and line), so an agent can fix findings without scraping terminal text.
3. Writing tools are marked as writing and are confined to the client's workspace, so the client can ask the person before anything is created on disk.
4. The server is a thin wrapper over the CLI (constitution VI), so the CLI stays the single interface and every rule, exit status and report stays the same.
5. One local, stdio-only server with no new dependency keeps Joistkit a toolkit, not a runtime, on Windows, macOS and Linux.

**Feature Branch**: not created (proposal only; this file lives on `duet/mcp-spec`)

**Created**: 2026-12-15

**Input**: Owner-approved task of 2026-12-15: "Write a draft spec and plan for an MCP server that
wraps the joist CLI so any coding agent can call joist new and joist verify as tools, read the
verify findings and evidence report as structured data, and list profiles."

**Sources**:
- Roadmap `specs/001-v1-roadmap/spec.md`: Post-v1 Backlog ("MCP server wrapping the CLI", second in
  order, "not startable before G4 passes"), User Story 5, gate G4, catalog entry 012 ("Out: MCP
  server (post-v1)").
- `.specify/memory/constitution.md` v1.4.0: Principle VI ("Any later interface (e.g. an MCP server)
  MUST wrap the CLI, not bypass it"; non-interactive, `--json`, deterministic outside the run
  section), Principle VII (claims are measured), Principle VIII (MCP server waits until app #2 has
  proven reuse; no speculative features), "Out of v1", and the post-v1 order in "Phase gates".
- The CLI as it is on `main` on 2026-12-15: `packages/cli/src/main.ts`, `new.ts`, `verify.ts`,
  `report.ts`, `findings.ts`, `profiles.ts`; `docs/cli.md`.
- Contracts of earlier specs the server would rely on: `specs/003-app-shell-workspace/contracts/cli-new.md`,
  `specs/005-architecture-checks-verify/contracts/cli-verify.md` and `contracts/evidence-report.md`.

## Dependency Status

- **Gate G4 has not passed.** The constitution (VIII) and the roadmap (FR-004, Post-v1 Backlog)
  forbid starting this work before it does. This document is a proposal only: no plan tasks, no
  code, no package.
- The roadmap orders the post-v1 backlog: upgrade engine first, then this server. Whether that order
  holds is decided in the post-v1 roadmap revision (roadmap User Story 5), not here.
- The CLI the server would wrap is still growing in v1 (`joist plan`, `joist apply`, `joist graph`,
  `verify --affected`, `verify --drift`). This proposal covers only what exists today (`new`,
  `verify`, the profile list) and names the later commands as follow-ups (FR-016).

## User Scenarios & Testing *(mandatory)*

There are three kinds of user:
- **Coding agents** working in a Joistkit app through an MCP client. They need to create an app,
  run verify, and read what failed.
- The **person running the agent**, who decides whether the agent may write files and run checks
  on their machine.
- The **project owner**, who reviews the agent's result by its evidence report (constitution V).

### User Story 1 - Run verify and read findings as data (Priority: P1)

An agent has changed a Joistkit app and calls the `verify` tool. The server runs `joist verify
--json` in the app's root folder, reports progress while the checks run, and returns the evidence
report as structured content: the result, the summary counts, the twelve rule rows and every
finding with rule, file, line and message. The agent fixes the findings and calls `verify` again
until the result is `passed`, then attaches the report to its result.

**Why this priority**: The constitution forbids reporting done without a green verify. This is the
call an agent makes on every task; everything else is less frequent.

**Independent Test**: In a freshly generated app, call `verify` from a test MCP client. The tool
result carries the same report that `joist verify --json` prints for the same files, and
`.joist/verify-report.json` and `.md` are written as the CLI writes them.

**Acceptance Scenarios**:

1. **Given** an app whose checks all pass, **When** the agent calls `verify`, **Then** the tool
   result is not an error, its structured content is the CLI's report with `ok: true`, and it names
   the report files.
2. **Given** an app with a seeded rule violation, **When** the agent calls `verify`, **Then** the
   tool result is marked as a failed run (not a protocol error), and the finding carries the rule,
   the file relative to the app root and the line, exactly as in the CLI report.
3. **Given** the folder is not a Joistkit app, **When** the agent calls `verify`, **Then** the
   result is a tool error carrying the CLI's error code (`NOT_A_TARGET`) and message.
4. **Given** a run in progress, **When** the client cancels the request, **Then** the CLI run is
   interrupted, no report is left behind (as with Ctrl-C), and no child process of the run keeps
   running.

---

### User Story 2 - Read the last evidence report without running anything (Priority: P1)

An agent or the person wants to see the last report, for example after a long run, or to attach it
to a result. They read the report resource (or call `read_report`). The server returns the JSON
report already on disk and its Markdown form, or says plainly that there is none.

**Why this priority**: Verify can take minutes; re-running it to see a result wastes that time.
Reading is also the safest entry point: no file is written and no process starts.

**Independent Test**: After one `verify` call, read the report resource; the content equals
`.joist/verify-report.json`. Delete the file and read again; the result says no report exists.

**Acceptance Scenarios**:

1. **Given** a report on disk, **When** the client reads it, **Then** it gets the JSON report as
   structured content and the Markdown report as text.
2. **Given** no report on disk, **When** the client reads it, **Then** it gets a clear "no report;
   run verify" error, not an empty object.
3. **Given** a report whose `schema` is not one the server knows, **When** the client reads it,
   **Then** the server says so and does not reinterpret it.
4. **Given** the files changed during the run (`fingerprint.unchangedDuringRun: false`), **When**
   the report is read, **Then** the result says it is not a pass, as the CLI summary does.

---

### User Story 3 - Create an app shell, with the person's consent (Priority: P2)

An agent is asked to start a new Joistkit app. It calls `list_profiles`, then `new` with an app
name and a profile. The client shows the person that this tool writes files and where; once
allowed, the server runs `joist new <app> --profile <profile> --json` in the chosen folder and
returns the path, versions and file list.

**Why this priority**: It happens once per app, not once per task, and a person can run the CLI by
hand for it. It is also the only tool that creates files outside `.joist/`, so it needs the
consent model to be right.

**Independent Test**: From a test client with one workspace root, call `new` with a valid name; the
folder appears under the root with the files the CLI lists. Call it again with the same name; the
result is the CLI's `TARGET_NOT_EMPTY` error and nothing on disk changed.

**Acceptance Scenarios**:

1. **Given** a valid name and profile inside a workspace root, **When** the agent calls `new`,
   **Then** the result is the CLI's JSON output (`ok`, `app`, `path`, `profile`, `versions`,
   `files`).
2. **Given** an invalid name, **When** the agent calls `new`, **Then** the result is a tool error
   with code `INVALID_APP_NAME` and the rule the name broke.
3. **Given** a target folder outside every workspace root the client declared, **When** the agent
   calls `new`, **Then** the server refuses before starting the CLI.
4. **Given** the client does not support asking the person, **When** the agent calls `new`,
   **Then** the tool still declares itself as writing (not read-only), so the client's own
   permission rules apply; the server never claims a person approved.

---

### User Story 4 - List profiles (Priority: P2)

An agent asks which profiles it can pass to `new`. It calls `list_profiles` (or reads the profiles
resource) and gets the supported ids. In v1 that is exactly `web-business`.

**Why this priority**: Needed only before `new`; small, read-only, and it keeps agents from
guessing a profile name.

**Independent Test**: Call `list_profiles`; the result lists exactly the profiles the CLI accepts.

**Acceptance Scenarios**:

1. **Given** the toolkit on `main`, **When** the agent calls `list_profiles`, **Then** the result
   is `["web-business"]`.
2. **Given** a later toolkit adds a profile, **When** the agent calls `list_profiles`, **Then** the
   new profile appears without a change to the server.

---

### User Story 5 - Same behavior on Windows, macOS and Linux (Priority: P3)

A person runs the server on any of the three operating systems the CLI supports. Paths in results
use forward slashes relative to the app root, as the report already does; cancellation interrupts
the run on each system.

**Why this priority**: The CLI and report are already written to be the same on every system
(`findings.ts`); the server must not break that. It is P3 because the v1 CI runs on Linux only, so
part of this needs new CI capacity (open question in the plan).

**Independent Test**: Run the server's unit and protocol tests on all three systems; run the
end-to-end verify test where Docker is available.

**Acceptance Scenarios**:

1. **Given** Windows, **When** the agent calls `verify`, **Then** findings show `src/x.ts`, not
   `src\x.ts`, and the result matches the Linux result outside the run section.
2. **Given** Windows, **When** the client cancels a run, **Then** the run stops and no report is
   left behind.

### Edge Cases

- **Two `verify` calls on the same app at once**: the CLI uses a fixed port for its containers
  (spec 005 FR-023, one run per machine). The server refuses a second concurrent run on the same
  machine with a clear error rather than starting it.
- **Client request timeout shorter than a verify run**: the run must not be left orphaned when the
  client gives up; the server treats a timeout like a cancellation.
- **Tool output too large for the client**: findings lists can be long. The structured content
  carries the whole report; the text content carries the CLI's short summary only.
- **Untrusted text in findings**: messages come from the code under check and from tool output.
  The server returns them as data and never turns them into instructions, tool descriptions or
  prompts.
- **App name looks like a path** (`../x`, `C:\x`): the CLI already rejects it (`INVALID_APP_NAME`);
  the server passes the name through unchanged and does not resolve it itself.
- **CLI not found or wrong version**: the server reports it at start-up and in every tool result,
  instead of failing on the first call with an unclear error.
- **CLI prints something that is not one JSON document**: the server returns an `INTERNAL` tool
  error with the first line of the output, never a guessed result.
- **The person has no workspace root declared**: writing tools refuse; read-only tools work on the
  folder the server was started in.

## Requirements *(mandatory)*

### Functional Requirements

**Wrapping the CLI (constitution VI)**

- **FR-001**: Every tool MUST be served by running the `joist` CLI as a child process with `--json`,
  with arguments passed as an array (no shell), and MUST NOT import or reimplement CLI logic
  (validation, template copy, check running, report building).
- **FR-002**: A tool's structured result MUST be the CLI's JSON output unchanged, plus the exit
  status. The server MUST NOT add, drop or rename fields of the report.
- **FR-003**: CLI error codes (`USAGE`, `INVALID_APP_NAME`, `UNKNOWN_PROFILE`, `TARGET_NOT_EMPTY`,
  `NOT_A_TARGET`, `TEMPLATE_TOO_OLD`, `INVALID_CHECK_LIST`, `INTERRUPTED`, `INTERNAL`, …) MUST map
  to MCP tool errors carrying the same code and message. A finished verify run with failed checks
  (exit 5 with a report) MUST be a tool result marked as an error that still carries the report,
  not a protocol error.
- **FR-004**: Anything the server needs that the CLI does not provide today (the profile list as
  JSON; possibly reading the last report) MUST be added to the CLI first, in its own change, and
  then wrapped. See "Proposed Changes Outside This Spec".

**Tools and resources**

- **FR-005**: The server MUST expose these tools:

  | Tool | CLI call | Writes | Notes |
  | --- | --- | --- | --- |
  | `list_profiles` | `joist profiles --json` (new, FR-004) | no | read-only |
  | `read_report` | reads the last report (FR-007) | no | read-only |
  | `verify` | `joist verify --json` in an app root | `.joist/verify-report.*`; starts the app's checks | long-running, progress, cancellable |
  | `new` | `joist new <app> --profile <p> --json` | a new app folder | never overwrites (CLI refuses a non-empty target) |

- **FR-006**: The server MUST expose the last report as resources: the JSON report
  (`application/json`) and the Markdown report (`text/markdown`) of a given app root, and the
  profile list. Resources MUST be read-only.
- **FR-007**: Reading the report MUST check its `schema` field (`joist-verify-report/1` today) and
  refuse an unknown one with a clear message.
- **FR-008**: Every tool MUST declare an input schema and an output schema. Output schemas MUST be
  taken from the CLI contracts (cli-new, cli-verify, evidence-report), not written separately, so
  that a contract change shows up as a failing test (SC-003).

**Permissions and confirmation**

- **FR-009**: Each tool MUST declare MCP tool annotations: `list_profiles` and `read_report`
  read-only; `verify` and `new` not read-only. `new` MUST NOT be declared destructive, because the
  CLI never overwrites; `verify` MUST be declared as reaching outside the server (it starts
  processes and containers). Annotations are hints to the client; the server MUST NOT rely on them
  for safety.
- **FR-010**: Writing tools MUST act only inside a workspace root: the client's declared MCP roots,
  or the folder the server was started in when the client declares none. A path outside every root
  MUST be refused before the CLI starts.
- **FR-011**: The server MUST NOT ask for or record consent itself as a substitute for the client's
  permission prompt. Whether it also asks the person through MCP elicitation, where the client
  supports it, is an open question for the owner (plan, Q3).
- **FR-012**: The server MUST be able to start in a read-only mode in which `new` and `verify` are
  not listed at all (not just refused). Whether this is the default is an open question (plan, Q3).

**Long runs, progress, cancellation**

- **FR-013**: `verify` MUST forward the CLI's progress lines (stderr, `• …`) as MCP progress
  notifications when the client sent a progress token, and MUST NOT put them in the result.
- **FR-014**: A cancellation (or a client disconnect) MUST interrupt the CLI run the way Ctrl-C does
  on every operating system, so that no report is written and no check process is left running.
- **FR-015**: The server MUST refuse a second concurrent `verify` on the same machine while one is
  running (spec 005 FR-023: one run per machine).

**Scope, transport, platform, constitution**

- **FR-016**: The server MUST cover only commands that exist when it is built. Later commands
  (`plan`, `apply`, `graph context`, `verify --affected`, `verify --drift`) are added by the spec
  that adds the command, or by a follow-up, never speculatively (constitution VIII).
- **FR-017**: The transport MUST be stdio only, started by the client as a local process. No
  network listener (see Out of Scope).
- **FR-018**: The server MUST run on Node.js 24 or newer on Windows, macOS and Linux, like the CLI,
  and MUST use only the Node.js standard library, unless the owner approves a dependency (plan,
  option B).
- **FR-019**: The server MUST be non-interactive towards the terminal, write protocol messages only
  to stdout and its own diagnostics only to stderr, and MUST NOT read the app's files except the
  report files it serves.
- **FR-020**: For the same pinned inputs, the server's results MUST be the same outside the
  report's `run` section, as the CLI's are (constitution VI).
- **FR-021**: The server MUST report the toolkit version, the CLI version it found and the MCP
  protocol revision it speaks in its initialize response.

### Out of Scope

- An HTTP or other network transport, remote hosting, authentication and multi-user use.
- Any tool that bypasses the CLI: editing app files, reading source code, running single checks,
  running a shell command.
- Wrapping commands that do not exist yet (`plan`, `apply`, `graph`, `--affected`, `--drift`):
  follow-ups per FR-016.
- MCP prompts, sampling and agent-side workflow guidance; the agent workflow stays in AGENTS.md and
  the checks (constitution I).
- Publishing the server to a package registry or an MCP registry ("Out of v1": hosted registry,
  public packages).
- Client-specific configuration files committed to the app template.
- Any change to the CLI's behavior, exit statuses or report format, other than the additions in
  "Proposed Changes Outside This Spec".

### Key Entities

- **Tool**: name, input schema, output schema (from a CLI contract), annotations, the CLI call it
  makes.
- **Resource**: URI, MIME type, the file or CLI output it reads; read-only.
- **Workspace root**: a folder the client declared (or the start folder); writing tools act only
  inside one.
- **Evidence report**: `joist-verify-report/1`, unchanged (spec 005 contract).
- **Run**: one running `verify`, with its progress token, cancellation and child process tree.

## Success Criteria *(mandatory)*

Each target below is a yes/no or an exact match. Any timing or adoption target needs a measurement
first; those are open questions in the plan, not numbers here.

### Measurable Outcomes

- **SC-001**: For 100% of the CLI's error codes, a test calls the matching tool into that error and
  gets a tool error with the same code and message.
- **SC-002**: For a fixed set of apps (fresh app, app with one seeded violation per rule that has a
  check), the `verify` tool's structured result equals `joist verify --json` byte for byte outside
  the `run` section.
- **SC-003**: Changing a field in a CLI contract without changing the server makes at least one
  server test fail.
- **SC-004**: 0 writing tool calls with a target outside every workspace root reach the CLI.
- **SC-005**: After a cancelled `verify`, 0 child processes of the run remain and no report file
  exists, on Linux, macOS and Windows.
- **SC-006**: The server adds 0 runtime dependencies (unless the owner chooses plan option B).
- **SC-007**: Each client named in the plan's client matrix lists the four tools and completes the
  User Story 1 flow, recorded in the spec's evidence file with the client version.
- **SC-008**: Whether agents do better through the server than through the shell is measured with
  the benchmark kit (spec 002, `bench`) before any claim is made (constitution VII). No target is
  set here.

## Proposed Changes Outside This Spec

These need their own approval; this proposal does not make them.

- **P1 – `joist profiles [--json]`** in the CLI: prints the supported profile ids. Today they exist
  only in `profiles.ts` and in the usage text, so the server could not list them without bypassing
  the CLI.
- **P2 – how to read the last report**: either the server reads `.joist/verify-report.json` (a file
  the CLI owns and documents), or the CLI gains a read-only `joist report [--json]`. Plan, Q2.
- **P3 – roadmap**: when this proposal is accepted after G4, the post-v1 roadmap revision gives it
  a number and a size, and the Traceability Matrix gets a row for it.

## Assumptions

- The CLI contracts of specs 003 and 005 stay as they are on 2026-12-15 until this is planned; if
  they change, this proposal is re-read against them.
- The MCP clients the owner cares about support stdio servers, tool annotations, structured tool
  output and progress notifications. Which ones support roots, cancellation and elicitation is not
  verified here (plan, Q5).
- Agents will run the server on the same machine as the app; nothing here assumes a remote agent.
