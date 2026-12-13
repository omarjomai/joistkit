# Feature Specification: Composition Primitives

**Feature Branch**: `004-composition-primitives`

**Created**: 2026-12-08

**Status**: In progress. Started while 003 awaits its owner tasks; implementation blocked until 003
is Done or the owner records an exception. The owner recorded that exception on 2026-12-08
(`work-log.md`, roadmap Revision Log), so implementation has started.

## Clarifications

### Session 2026-12-08

- Q: Do the web primitives stay in 004? → A: Option A. Split: 004 delivers the 8 server-side
  primitives and the generated client; spec 004b takes the web primitives. Cuts C1 (job
  schedules), C2 (nested operation calls) and C3 (retry back-off) move to their first consumer.
- Q: How do apps receive the primitives' runtime code? → A: Option A, a vendored, lockfile-pinned
  package.
- Q: When do event handlers run? → A: Option A, inside the emitting operation's transaction.
- The four open spec 003 decisions stay open; 004 builds on 003's current state (TypeScript
  6.0.3, pnpm's default release age, repository-wide `.gitignore`).
- Proposals P1 and P2 applied to the roadmap; P3 stays with 004b.

**Input**: User description: "Implement the 12 Codebase composition primitives with types that
reject misuse, transactional operations, and a generated API client. See roadmap 001, spec 004."

**Sources**:
- Roadmap `specs/001-v1-roadmap/spec.md`: Phase 1, catalog entry 004 (In, Out, Exit evidence).
- `.specify/memory/constitution.md` v1.2.0: Principles II, IV, V and VI, and architecture rules 3
  and 5.
- `Codebase v1 Spec.md`, section "Composition language".
- The spec 003 toolkit as it exists on 2026-12-08: `templates/web-business/` (template version 1)
  and `packages/`.

## Dependency Status

Roadmap rule FR-007 says a child spec must not start implementation until its dependencies are
Done. 004 depends on 003. 003 is implemented (54 of 57 tasks), but three owner tasks are still
open: T041 (hosted CI run), T055 (timed setup) and T056 (hours log). So 003 is not Done.

- This spec, its plan, its tasks and the analysis may be written now. No code, template change or
  package for 004 is written until 003 is Done or the owner records an exception. The owner
  recorded the exception on 2026-12-08.
- 004 builds on the 003 shell as it is: the web-business template, the `codebase new` command, and
  the design-system starter packages. If 003 changes before it is Done, 004's plan is checked
  again before implementation starts.
- Nothing here changes spec 002's benchmark kit.

This spec owns none of the decisions in the roadmap's Decision Register (D1–D7). The three
questions below are new decisions that are local to 004.

## User Scenarios & Testing *(mandatory)*

There are two kinds of user:
- **Coding agents** write the app-specific code of a Codebase app.
- The **project owner** reviews that code and builds reference app #1 (specs 006 and 007) with the
  same primitives.

Both need one small, typed vocabulary in which a wrong composition is a compile error rather than
a review comment. Business rules must sit in one place, every operation must run safely, and the
web app must reach the server only through generated code.

### User Story 1 - Write a business operation once, call it safely (Priority: P1)

An agent adds a feature to an app: a "note" record and two actions, "create note" and "list
notes". It writes one entity definition and two operation definitions. Each operation states
its input, its output, who may call it, and whether it is audited. Without writing any
request-handling code by hand, each operation becomes reachable over the app's API. Each one
runs inside a single database transaction and writes an audit entry when asked to.

**Why this priority**: Operations are where business rules live (constitution Principle II).
Everything later builds on them: reference app #1, the core modules, and app #2.

**Independent Test**: In the "notes" fixture app (FR-021), which follows the layout of an app
created by `codebase new`:
1. Add the example entity and the two operations.
2. Call them through the app's API.
3. Confirm that the created record is returned by the list.
4. Confirm that the audit entry exists for the audited operation.
5. Confirm that an operation that fails halfway leaves no partial write.

**Acceptance Scenarios**:

1. **Given** an app with the example entity and the "create note" operation, **When** a
   permitted caller sends valid input, **Then** the record is stored and returned in the declared
   output shape.
2. **Given** the same operation, **When** the input breaks the declared schema, **Then** the call
   is rejected with a validation error that names the field, and nothing is written.
3. **Given** an operation whose handler fails after its first write, **When** it is called,
   **Then** no write from that call remains (one transaction per operation).
4. **Given** an operation declared as audited, **When** it succeeds, **Then** exactly one audit
   entry records the operation, the caller, the time and the affected record. **When** it fails,
   no audit entry remains.
5. **Given** a caller who lacks the operation's permission, **When** they call it, **Then** the
   call is refused as forbidden, and nothing is written or audited.

---

### User Story 2 - Wrong compositions fail before they run (Priority: P1)

An agent writes an operation without a policy, or returns a value that does not match the
declared output. Or it subscribes to an event that does not exist, or registers a module with
configuration that breaks the module's schema. The type checker rejects each of these with an
error at the line where the mistake is. Nothing reaches review or production.

**Why this priority**: This is the reason the primitives exist. The roadmap's exit evidence for
004 is "type tests proving each misuse case fails".

**Independent Test**: Run the misuse catalog: one small file per misuse case, each expected to fail
type-checking with a specific error. Every case fails with its expected error, and the correct form
of each case type-checks cleanly.

**Acceptance Scenarios**:

1. **Given** the misuse catalog (FR-020), **When** it is type-checked, **Then** every type-level
   case fails on its marked line with its expected error, and the paired correct example passes.
   Each start-up case fails at assembly or start with its expected message.
2. **Given** an operation definition with no policy, **When** it is type-checked, **Then** it
   fails. There is no default that makes an operation public.
3. **Given** a misuse case that the type checker cannot catch (if any), **When** the catalog is
   written, **Then** that case is listed with the start-up or test check that catches it instead.
   No case is silently left out.

---

### User Story 3 - The web app talks to the API only through a generated client (Priority: P1)

The web app needs data. The agent calls the operation through a client that is generated from
the operation definitions, with full typing of input and output. Nobody writes request code or
API types by hand. When an operation changes, regenerating the client updates the types, and the
web code that no longer matches fails to type-check.

**Why this priority**: The roadmap's exit evidence requires "an example operation reachable only
through the generated client". Constitution rule 5 needs this groundwork before spec 005 makes it
a failing check.

**Independent Test**: In a new app, call the example operations from the web app through the
generated client. Change an operation's output and regenerate: the web code that used the old
field fails to type-check. Run the generator twice: there is no difference.

**Acceptance Scenarios**:

1. **Given** an app with operations, **When** the API description and client are generated,
   **Then** every operation appears in the description with its input, its output and its access
   rule, and the client offers one typed call per operation.
2. **Given** unchanged operations, **When** generation runs again, **Then** the generated files are
   byte-identical.
3. **Given** a generated client that is older than the operations, **When** the app's checks run,
   **Then** they fail and name the stale files.
4. **Given** a new app from `codebase new`, **When** its start page checks the API, **Then** it does
   so through the generated client. The health check that 003 wrote by hand is now an operation
   (003 follow-up).

---

### User Story 4 - React to something that happened (Priority: P2)

An agent wants "when a note is archived, do X". It defines a "note archived" event with a
typed payload, emits it from the archive operation, and registers a handler for it with `on`.
The handler's effects and the operation's effects succeed or fail together.

**Why this priority**: Events are how modules talk without importing each other's internals
(Principles II and III). Reference app #1 needs them for notifications and audit. P2, because
operations alone already give a working app.

**Independent Test**: Emit the example event from an operation that has a registered handler.
Confirm that the handler's write is present after success, and that neither write is present when
the handler fails.

**Acceptance Scenarios**:

1. **Given** an event with a handler, **When** the operation that emits it succeeds, **Then** the
   handler has run exactly once with the typed payload.
2. **Given** a handler that fails, **When** the operation runs, **Then** the outcome follows the
   delivery rule chosen in FR-016.
3. **Given** a handler registered for an event that no module defines, **When** the app is
   type-checked, **Then** it fails.

---

### User Story 5 - Run work in the background (Priority: P2)

An agent needs work that should not hold up a request, such as sending an email or expiring old
invitations. It defines a job with a typed payload, and enqueues it from an operation, or gives it
a schedule. The job runs outside the request. Enqueuing is part of the operation's transaction, so
a failed operation enqueues nothing. A failing job is retried and then recorded as failed.

**Why this priority**: Invitations need expiry and email sending in spec 006. P2, because the first
operations work without it.

**Independent Test**: Enqueue the example job from an operation, then see it run once. Make the
operation fail after enqueuing, then see that no job runs. Make the job fail, then see it retried
up to its limit and recorded as failed.

**Acceptance Scenarios**:

1. **Given** an operation that enqueues a job and succeeds, **When** the job runner is active,
   **Then** the job runs once with its typed payload.
2. **Given** an operation that enqueues a job and then fails, **When** the transaction rolls back,
   **Then** the job never runs.
3. **Given** a job that keeps failing, **When** its retry limit is reached, **Then** it stops, and
   its failure is recorded with the error message.
4. *Deferred by cut C1 (FR-002 = A)*: **Given** a job with a schedule, **When** the schedule comes
   due, **Then** it runs once per due time, even with several app processes. Not delivered in 004;
   the first spec that needs schedules (006, invitation expiry) adds it.

---

### User Story 6 - Assemble an app from modules (Priority: P3)

The app's root definition lists its modules and their configuration. Each module groups its
entities, operations, events and jobs. At start, the app validates every module's configuration
against that module's schema and refuses to start with a clear message if it is wrong. A new app
from `codebase new` already has this root definition, with the shell's own system module.

**Why this priority**: Specs 008–010 turn modules into installable packages. 004 only needs modules
as typed groups, so that 006 and 007 can build reference app #1 module by module.

**Independent Test**: Add a module with a configuration schema to a new app. Give it valid
configuration, and the app starts. Give it invalid configuration, and the app refuses to start,
naming the module and the field. List the same module twice, and type-checking fails.

**Acceptance Scenarios**:

1. **Given** an app root that lists two modules with valid configuration, **When** the app starts,
   **Then** both modules' operations are reachable and their jobs and handlers are registered.
2. **Given** invalid configuration for one module, **When** the app starts, **Then** it exits
   before serving, with a message naming the module and the field.
3. **Given** two modules that define an operation with the same name, **When** the app is
   assembled, **Then** assembly fails and names both modules.

### Edge Cases

- **Operation that only reads**: it still runs in a transaction, and is never audited unless
  declared audited.
- **Operation that calls another operation**: deferred by cut C2 (FR-012). In 004 an operation
  cannot call another operation through the primitives; shared logic goes into a plain function
  that both handlers call within the one transaction.
- **Concurrent updates to the same record**: the transaction isolation level is stated, and a
  conflict is reported as a retryable error, not as a silent overwrite.
- **Operation output containing fields that are not declared** (for example a password hash
  stored in the record): undeclared fields are removed before the response is sent.
- **Very large list results**: list operations take a page size with a documented maximum. A
  request above it is rejected, not truncated silently.
- **Event emitted outside an operation**: impossible by type, because events can only be emitted
  from an operation's context or a job's context.
- **Job payload that no longer matches after a code change**: the job fails validation, is
  recorded as failed with a clear message, and is not retried endlessly.
- **Client regenerated while the API is running a different version**: out of scope. Client and
  server come from the same build in one image.
- **Tenant-scoped entity read without an organization in context**: refused. Data is never
  returned across organizations (constitution Principle IV). The full isolation test template
  belongs to spec 006 (rule 4).

## Requirements *(mandatory)*

### Functional Requirements

**Vocabulary and locations**

- **FR-001**: The toolkit MUST provide exactly the 12 primitives in constitution Principle II. 004
  delivers the ones listed in FR-002. Each primitive has one documented home location in an app,
  for example operations in `server/operations/*.ts`.
- **FR-002**: Scope of the primitives (owner answer, 2026-12-08: option A). 004 delivers the 8
  server-side primitives (`defineApp`, `defineModule`, `defineEntity`, `defineOperation`, `can`,
  `defineEvent`, `on`, `defineJob`) and the generated client. Spec 004b delivers `slot`,
  `defineListPage`, `defineFormPage` and `defineDetailPage` with the page patterns they need; it
  runs after 004 and before 006. All 12 together were estimated at 15.75–17.75 engineer-days,
  above the roadmap's M limit of 10. Three features move to their first consumer: C1 job
  schedules (the schedule parts of FR-017 and FR-018, US5 scenario 4), C2 nested operation calls
  (FR-012), and C3 retry back-off.
- **FR-003**: The primitives MUST reach an app in a way that keeps the app buildable and runnable
  without the toolkit (constitution Principle VI). Owner answer, 2026-12-08: as a vendored,
  lockfile-pinned package, like the design-system packages in 003. Every app gets the same tested
  code, an edited copy fails the frozen install, and upgrades are a new release.
- **FR-004**: Every primitive MUST be usable only in a typed way: no `any` in its public
  signatures, and a misuse fails type-checking wherever the type system can express the rule
  (FR-020).

**Entities (`defineEntity`)**

- **FR-005**: An entity definition MUST declare its fields with types, which field is the
  identifier, and whether it is tenant-scoped. A tenant-scoped entity carries the organization
  reference. The scoped access helper (`ctx.tenant`) always filters and stamps the caller's
  organization, and refuses as forbidden when there is none. Unscoped access to a tenant table
  through the raw transaction is possible in 004; rules 2 and 4 (specs 005, 006 and 011) make it a
  failing check, and 006's isolation template proves it on every endpoint.
- **FR-006**: Each entity MUST produce its database table definition and its validation schemas
  (create input, update input, output) from the one definition. The app's migration step picks up
  new and changed entities through the existing migration tooling.

**Operations (`defineOperation`, `can`)**

- **FR-007**: An operation definition MUST declare a name, an input schema, an output schema, a
  policy, and a handler. It MAY declare an audit option and an HTTP method and path. Without a
  method and path, a documented convention derived from its module and name applies.
- **FR-008**: The policy is REQUIRED, and there is no public default (constitution Principle IV,
  rule 3). A policy is built with `can(...)` from named permissions, or declared explicitly as
  public or as any signed-in caller. Permissions are named per module.
- **FR-009**: Who the caller is comes from an actor provided to every operation. 004 defines the
  actor's shape: user, organization and permissions. It also provides a test actor. Real sign-in
  is spec 006 (decision D3).
- **FR-010**: Every operation call MUST: validate its input; check its policy before any read or
  write; run its handler in one database transaction; strip undeclared output fields; and, when
  audited, write one audit entry in the same transaction. Every state-changing operation in a
  reference app MUST be audited (Principle IV). 004 provides the option and the audit record.
- **FR-011**: Errors MUST map to a fixed set of outcomes that every caller can handle: validation
  error (with field paths), forbidden, not found, conflict (retryable), unavailable (a dependency
  such as the database cannot be reached; retryable), and internal error (without internal
  details). Each has one documented status and error body.
- **FR-012**: *Deferred by cut C2 (FR-002 = A).* An operation MAY call another operation; the inner
  call runs in the caller's transaction and still checks its own policy. Not delivered in 004.

**API exposure and generated client**

- **FR-013**: Every operation MUST be reachable over the app's API with no request-handling code
  written by hand per operation. The API description and the web client are generated from the
  operation definitions (Principle II, rule 5).
- **FR-014**: Generation MUST be deterministic, and the app's checks MUST fail when the generated
  files are older than the operations. Spec 005 later adds this to `codebase verify`.
- **FR-015**: The shell's start page MUST check the API through the generated client, and the
  shell's health check MUST be an operation with an explicit public policy. This removes the two
  hand-written pieces recorded in 003's Complexity Tracking. The path `GET /api/health` and the
  200 / 503 behaviour stay, so the container health check and the CI wait keep working. The 503
  response becomes the standard "unavailable" error body (FR-011) instead of 003's
  `{status, database}` body. 003's shell contract and health unit test change with the new
  template version.

**Events (`defineEvent`, `on`)**

- **FR-016**: An event definition MUST declare a name and a payload schema. Operations and jobs
  emit events through their context, and `on` registers a typed handler. Owner answer, 2026-12-08:
  handlers run inside the emitting operation's transaction, so the handler and the operation
  succeed or fail together. Work that should not slow the operation goes into a job.

**Jobs (`defineJob`)**

- **FR-017**: A job definition MUST declare a name, a payload schema, a handler, and a retry limit.
  Schedules are deferred by cut C1 (FR-002 = A). Jobs are enqueued from operations or event handlers inside their
  transaction, so a rolled-back operation enqueues nothing.
- **FR-018**: Jobs MUST run outside request handling and be retried up to their limit. A job that
  still fails is recorded as failed, with its error, and can be inspected. Retries use a fixed
  delay (back-off is cut C3). Scheduled jobs are deferred by cut C1.

**App and modules (`defineApp`, `defineModule`)**

- **FR-019**: A module definition MUST group its entities, operations, events, handlers, jobs and
  permissions under one id. It declares a configuration schema. The app root definition lists
  modules with their configuration, which is validated at start. Duplicate module ids, and
  duplicate operation, event or permission names, fail assembly. This is module grouping only: the
  manifest, requirements, ownership and installation are specs 008–010.

**Proof**

- **FR-020**: A misuse catalog MUST cover at least the cases below. Each is a type test that must
  fail, paired with a correct version that must pass. Cases the type system cannot express are
  checked at assembly or start, with a test:
  - (a) operation without policy;
  - (b) handler output that does not match the output schema;
  - (c) handler reading an input field that is not declared;
  - (d) `can` with a permission that no module declares;
  - (e) emitting an event with the wrong payload;
  - (f) `on` for an unknown event;
  - (g) enqueuing a job with the wrong payload;
  - (h) module configuration that breaks its schema (at start);
  - (i) the same module listed twice;
  - (j) a tenant-scoped entity used without an organization in context;
  - (k) calling the generated client with the wrong input;
  - (l) web code reading an output field that the operation does not declare.
- **FR-021**: An example module MUST ship as executable evidence: "notes", with create, list and
  archive operations, one event, one job and one audited operation. It is a toolkit test fixture
  only. It is never copied into generated apps, and it is not a reference app #1 module (whose
  modules are extracted from the real app, Principle III). Its operations must be reachable only
  through the generated client, with integration tests against a real database for transactions,
  audit, events and jobs.
- **FR-022**: New apps from `codebase new` MUST include the primitives wired in, an app root
  definition, the generated-client setup and the converted health operation. Apps generated
  before this change are not upgraded (upgrades are out of v1).
- **FR-023**: The toolkit code delivered here MUST carry the bootstrap evidence report of
  constitution Principle V (typecheck, tests, Semgrep with no high-severity finding, jscpd), and a
  freshly generated app MUST also pass it.

### Out of Scope

- Module manifest, catalog, install eligibility, `plan` and `apply`, provenance and drift (specs
  008–010).
- Code graph and graph-based checks for rules 2 and 3 (spec 011).
- Architecture rules as failing checks, and `codebase verify` (spec 005). This spec provides the
  types and the generated client that those checks build on.
- Sign-in, sessions, organizations and invitations (spec 006). 004 uses a test actor.
- If FR-002 = A: `slot`, `defineListPage`, `defineFormPage`, `defineDetailPage`, and new
  design-system page patterns (the proposed spec 004b).
- Upgrading apps generated by an earlier template version.

### Key Entities

- **Entity definition**: a business record type: fields, identifier, tenancy, owning module.
- **Operation definition**: a named business action: input, output, policy, handler, audit
  option, API exposure.
- **Policy**: who may call an operation, built from permissions (`can`), or declared public, or
  any signed-in caller.
- **Actor**: the caller as an operation sees it: user, organization, permissions. Provided by
  sign-in from 006 on, and by a test actor until then.
- **Audit entry**: one record per audited operation call: operation, actor, organization, time,
  affected record, outcome.
- **Event definition and handler**: a named, typed fact, and the code that reacts to it.
- **Job definition and job run**: typed background work, and each attempt of it: status,
  attempts, last error.
- **Module definition and app root**: the grouping of the above, and the list of modules with
  their configuration.
- **Generated API description and client**: derived files, never edited by hand.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of misuse catalog cases (at least 12, FR-020) fail with their expected error:
  type-level cases on their marked line, start-up cases at assembly or start. 100% of their correct
  versions pass.
- **SC-002**: The example module's web calls go 100% through the generated client: a search of the
  web source finds 0 direct request calls and 0 hand-written API types.
- **SC-003**: In the transaction tests (failure after the first write; failing audited operation;
  failing event handler; failed operation after enqueuing a job), 0 partial writes, 0 stray audit
  entries and 0 stray jobs remain.
- **SC-004**: Adding one operation to an existing module, and calling it from the web app,
  changes at most 3 hand-written files: the operation file, the module's list of operations and
  the calling page. Everything else is generated.
- **SC-005**: Running generation twice gives byte-identical output. A stale generated client is
  detected by the app's checks in 100% of the tested cases.
- **SC-006**: A new app from `codebase new` still passes its full CI sequence from 003 (steps 0–9)
  with the primitives, the generated client and the converted health operation.
- **SC-007**: The implementation fits roadmap size M (10 engineer-days or less), measured from
  logged hours. Under FR-002 = A, it is planned at about 9.5 days.
- **SC-008**: The bootstrap evidence for the toolkit and for a fresh app shows 0 high-severity
  security findings and 0 duplicated blocks above the threshold.

## Assumptions

- Stack and tooling follow the constitution's stack table and spec 003's choices:
  - pnpm workspaces;
  - React + Vite single-page app;
  - TypeScript 6.0.3 in the shell (003 work-log; still an open owner question in 003, which 004
    does not answer);
  - Zod 4 for every schema;
  - Drizzle for tables and migrations.

  The primitives' public names are the product's vocabulary (constitution Principle II), not an
  implementation choice.
- The roadmap's 004 entry says "every operation in a transaction with optional audit entry". The
  constitution makes audit mandatory for state-changing operations in reference apps. 004 provides
  the option; 006 and 007 apply it.
- Actor and permissions are defined here, but only enforced against real sign-in from 006 on
  (decision D3 stays with 006). Until then, tests use a test actor, and the shell's only operation
  (health) is explicitly public.
- Tenant isolation is designed in here (FR-005). The integration test template proving it on every
  endpoint is spec 006's (rule 4, gate G1).
- Real-database integration tests are needed for transactions. They use a disposable PostgreSQL
  per test run (the constitution's stack: Testcontainers). This brings forward a tool that the 003
  follow-ups had assigned to 006.
- The page primitives need page patterns (list, form, detail) that the design-system starter set
  does not have. Constitution v1.2.0 keeps the starter set minimal. That question belongs to
  whichever spec delivers the page primitives (004b under FR-002 = A).
- Upgrading existing apps is out of v1, so the new template version applies only to newly
  generated apps.

## Proposed Changes Outside This Spec

These were proposals. On 2026-12-08 the owner approved P1 and P2, which are applied to the roadmap
(P1's row also records the FR-007 exception). P3 stays with 004b. The constitution is unchanged.

**P1 – Roadmap 001: record the early start.** Add a Revision Log row:

> 2026-12-08 | 004 specified, planned and tasked while 003 awaits its owner tasks (T041, T055,
> T056); implementation blocked by FR-007 until 003 is Done or the owner records an exception.

**P2 – Roadmap 001: split 004 (only if FR-002 = A).** Replace the 004 catalog entry's In list with
the 8 server-side primitives plus the generated client. Add a new entry:

> **004b – web-primitives** · Phase 1 · M · depends on: 004
> - Goal: pages are composed from typed page primitives and extension slots.
> - In: `slot`, `defineListPage`, `defineFormPage`, `defineDetailPage`; list, form and detail page
>   patterns in the design-system starter set; loading, empty, error and no-permission states in
>   Arabic and English; type tests for page misuse.
> - Out: real screens of reference app #1 (006, 007).
> - Exit evidence: an example list, form and detail page built only from page primitives, with
>   their states tested in both languages; type tests for each page misuse case.

Then update:
- the Dependency Map: `004 ─┬─► 005`, and `004 ─► 004b ─► 006 ─► 007`;
- the Traceability Matrix: "12 composition primitives" is split between 004 and 004b;
- the Phase 1 estimate, with a Revision Log row.

**P3 – Constitution (only if FR-002 = A, decided in 004b).** The page patterns would grow the
design-system starter set. The current text says the set is "minimal" and is "replaced, not grown,
when the design-system project ships". 004b should propose wording that allows the page patterns
needed by the page primitives, or the owner rules on it then.
