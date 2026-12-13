# Research: Composition Primitives (spec 004)

**Date**: 2026-12-08. Planning only: nothing was installed, built or run. Version pins come from
the spec 003 template (`templates/web-business`, template version 1) and the spec 002 reference
apps. Dependencies that are new here get their pins at implementation time.

**Tags** mark what each decision depends on:
- **[Q1]**, **[Q2]**, **[Q3]**: the three open questions in the spec (FR-002, FR-003 and FR-016).
  The owner answered option A for all three on 2026-12-08.
- **[TS]**, **[AGE]**, **[IGN]**: three of the four open spec 003 decisions:
  - [TS]: TypeScript 6.0.3 or 7.0.2;
  - [AGE]: the pnpm release-age window;
  - [IGN]: the scope of the root `.gitignore`.

  The fourth, the roadmap status line, does not affect 004.

## R1 – Scope and size [Q1]

- **Decision**: 004 delivers the 8 server-side primitives (`defineApp`, `defineModule`,
  `defineEntity`, `defineOperation`, `can`, `defineEvent`, `on`, `defineJob`) and the generated
  client. The 4 web primitives move to the proposed spec 004b (spec P2). Three features are cut,
  each to its first consumer (constitution VIII), and stated in the Q1 option:
  - **C1, job schedules** (and "once per due time across processes"). First consumer:
    invitation expiry in 006. It can also be checked when an invitation is accepted. This removes
    spec US5 scenario 4 and the schedule part of FR-017 and FR-018 from 004.
  - **C2, nested operation calls** (FR-012). No consumer in 004. 006 or 007 adds them if needed.
  - **C3, job retry back-off policies**. 004 keeps a fixed retry limit with a fixed delay.
- **Size**: estimated bottom-up, in engineer-days.

  | Work | All 12 | Q1 = A with cuts |
  | --- | --- | --- |
  | Primitives package, build, vendored release (shared pack helper with 003's `ds-release`) | 0.5 | 0.5 |
  | `defineEntity` (Drizzle table, derived Zod schemas, tenancy) | 1.0 | 1.0 |
  | `defineOperation`, `can`, actor, error outcomes, executor, audit | 1.75 | 1.5 |
  | HTTP router from the registry, error mapping | 0.75 | 0.75 |
  | OpenAPI and client generator, stale check | 1.0 | 1.0 |
  | `defineEvent`, `on` | 0.5 | 0.5 |
  | `defineJob`: queue table, worker, retries (and schedules) | 1.5 | 0.9 |
  | `defineModule`, `defineApp`, start-time checks | 0.75 | 0.75 |
  | Misuse catalog and its harness | 1.0 | 1.0 |
  | "notes" fixture and real-database integration tests | 1.25 | 1.0 |
  | Template version 2 (wiring, health operation, generated client, lockfile) | 1.0 | 1.0 |
  | End-to-end runs, evidence, review | 0.75 | 0.6 |
  | Web primitives, page patterns, page states in both languages, page type tests (004b) | 5.0–7.0 | — |
  | **Total** | **15.75–17.75** | **9.5** |

  All 12 is 15.75–17.75 days, above size M (10). With Q1 = A and the cuts, the estimate is 9.5,
  inside M with a thin margin.
- **Next cut**, prepared in case the margin goes: if Phase 2 of `tasks.md` takes more than 4 days,
  move `defineJob` (T-jobs) to a small spec before 006, its first consumer. Record this in
  `work-log.md` and propose it to the owner before continuing (roadmap SC-003). Nothing grows
  instead.
- **Option B**: keep all 12. Then 004 needs a roadmap size exception, and 005 cannot start until
  the web part is done.

## R2 – How apps receive the primitives [Q2]

- **Decision**: a toolkit package `packages/primitives` (`@codebase/primitives`). It is built and
  packed into `templates/web-business/vendor/codebase/codebase-primitives-<version>.tgz`, and the
  app's lockfile pins it, the same way as the design-system packages (003 research R4).
- **Runtime dependencies**: Zod, Drizzle ORM, `pg` and the NestJS core are **peer dependencies**.
  The app already pins them (template version 1), so there is one instance of each, and no
  vendored package depends on another vendored package (`blockExoticSubdeps`).
- **Generator**: the package ships a `codebase-gen` bin (R7) that runs inside the app, with no
  toolkit present. Its type generator (`openapi-typescript`) is an app dev dependency.
- **Release**: `scripts/primitives-release.ts`. It packs twice, compares the bytes and vendors the
  result. It shares one pack helper with `scripts/ds-release.ts`, refactored out of it, so jscpd
  stays at 0 clones. The template's `template.json` gains `primitives: "<version>"`, and a toolkit
  test checks it as T023 does for the design system.
- **Alternatives**: copying the source into the app (option B). It is editable, but drift is
  unchecked until 010. A git dependency would make the app depend on the toolkit (Principle VI).
- **Under Q2 = B**: there is no release script and no `vendor/codebase/`. The template gets
  `packages/primitives/` as source, and the stale check also covers that copy.

## R3 – When event handlers run [Q3]

- **Decision**: handlers run synchronously inside the emitting operation's transaction, in
  registration order. A handler error aborts the operation (rolled back), and the error is mapped
  like any operation error. Handlers get the same context: transaction, actor, emit, enqueue.
- **Rationale**: this has the smallest invariant surface: all or nothing, no outbox, no duplicate
  delivery. Slow or external work goes into a job, which is enqueued in the same transaction (R8).
- **Under Q3 = B**: add an outbox table written in the transaction, a dispatcher in the job worker,
  at-least-once delivery, and idempotency guidance for handlers. That is about +1 day, over M.

## R4 – Entities on Drizzle

- **Decision**: `defineEntity({ name, columns, tenant })` builds a Drizzle `pgTable` from the column
  builders. It adds an `id` (uuid, default random) and, when `tenant: true`, a non-null
  `organization_id` with an index. It derives three Zod schemas: `insert` and `update` (partial,
  without `id` and `organizationId`) for input, and `select` for output.
- **Tenant access**: inside an operation, `ctx.tenant(entity)` returns query helpers that always add
  `organization_id = actor.organizationId`. If the actor has no organization, it fails with
  "forbidden". Unscoped access to a tenant table through `ctx.db` is possible in code. The rule-2
  and rule-4 checks catch that later (005, 006, 011), and 006's integration template proves
  isolation on every endpoint.
- **Migrations**: the generator (R7) also writes `apps/api/src/generated/schema.ts`, which exports
  every entity's table. `drizzle.config.ts` points `drizzle-kit generate` at it, so migrations come
  from entity definitions (003 follow-up for 004).
- **Open checks at implementation**:
  - (a) Whether the pinned Drizzle (0.45.4) derives Zod 4 schemas through `drizzle-zod` or
    through built-in helpers, and which version pairs with Zod 4.6.5.
  - (b) Whether `drizzle-kit` 0.31.11 picks up tables re-exported from a generated barrel.
  - Fallback for (b): the generator writes the table definitions themselves.

## R5 – Operations, policies, actor, errors

- **Decision**:
  - `defineOperation({ name, kind, input, output, policy, audit?, http?, handler })`. `kind` is
    `'query'` or `'command'`.
  - The handler gets `{ input, actor, db, tenant, emit, enqueue }`. `db` is the transaction.
  - The executor validates input, checks the policy, opens a transaction, runs the handler and
    the handlers of the events it emitted, then parses the output with the output schema (Zod
    object parsing strips undeclared keys). For audited operations it inserts the audit entry, then
    commits.
  - Isolation is PostgreSQL's default, READ COMMITTED. A unique violation maps to `conflict`.
    Serialization failure 40001 and deadlock 40P01 map to `conflict` with `retryable: true`.
  - Connection errors map to `unavailable` (FR-011).
- **Policies without a 13th primitive**: a permission is declared by calling `can` in the module's
  `server/policies.ts`, for example `export const createNotes = can('notes.create')`. The module
  definition lists its policies. `defineOperation` requires a `policy`. The type has no default,
  which is misuse case (a). The two non-permission policies are exported constants of the package
  (`publicAccess`, `signedIn`), not new primitives. An operation whose `can` policy is not listed
  in its own module, or a module that depends on another module's permission, fails at assembly.
  That is misuse case (d), a start-up case.
- **Actor (provider-neutral, does not decide D3)**: `{ userId: string | null; organizationId:
  string | null; permissions: ReadonlySet<string> }`. The server takes an `ActorResolver`, a
  function from request to actor. 004 ships only `anonymousActor`, under which only `publicAccess`
  operations pass, and `testActor(...)` for tests. 006 provides the real resolver.
- **Cut C2**: no nested `ctx.call`. FR-012 moves to the first spec that needs it.

## R6 – HTTP exposure without hand-written controllers

- **Decision**: one router is built from the operation registry and mounted in the Nest app under
  `/api`. No per-operation controller is written. 003's `health.controller.ts` and the
  `@nestjs/common` decorators in app code go away.
- **Convention**:
  - `query` operations: `GET /api/<module>/<operation-kebab>`. The input comes from the query
    string, so query inputs are flat objects of strings, numbers and booleans.
  - `command` operations: `POST /api/<module>/<operation-kebab>`, with a JSON body.
  - `http: { method, path }` overrides the convention. The health operation uses it to keep
    `GET /api/health` (spec FR-015).
- **Error body**: `{ "error": { "code", "message", "issues"?, "retryable"? } }`, with status 400,
  403, 404, 409, 503 or 500 (contracts/http-api.md).

## R7 – OpenAPI and generated client

- **Decision**: `codebase-gen` (bin in `@codebase/primitives`) imports the app root from the built
  API. It writes:
  - `apps/web/src/generated/openapi.json`: OpenAPI 3.1 from `z.toJSONSchema`, the same method as
    the spec 002 reference apps;
  - `apps/web/src/generated/api.ts`: types from `openapi-typescript`, plus a typed client made
    with `openapi-fetch`, one call per operation;
  - `apps/api/src/generated/schema.ts`: entity tables for drizzle-kit (R4).

  Output is sorted and formatted deterministically. `codebase-gen --check` regenerates in memory,
  compares, and exits non-zero naming the stale files.
- **Where the check runs**: inside the shell's existing `pnpm typecheck` script. CI keeps exactly
  steps 0–9 (spec SC-006, and 003's CI test asserts the step list).
- **Starting pins**: `openapi-typescript` 7.13.0 and `openapi-fetch` 0.17.0, from the spec 002
  reference app. **[TS]**: `openapi-typescript` needs the TypeScript JS API, which 7.0.2 does not
  ship. That works under 003's current TypeScript 6.0.3. Under TS 7, the generator needs its own
  TS 6 install, as the reference app's `@app/api-codegen` package does (about +0.25 day).
  **[AGE]**: new packages may need release-age exceptions, recorded as in 003.
- **Committed generated files**: they live under `apps/*/src/generated/` and are not ignored by the
  shell's `.gitignore`. **[IGN]**: the root `.gitignore` question affects only the toolkit's
  `dist/`, which is never committed (only the packed `.tgz` is).

## R8 – Jobs

- **Decision**: a small queue on PostgreSQL, with no extra dependency.
  - **Table**: `codebase_jobs` (data-model.md).
  - **Enqueue**: `ctx.enqueue(job, payload)` inserts a row in the current transaction. A rollback
    removes it (FR-017).
  - **Worker**: in-process, started with the server. It polls every second using
    `SELECT … FOR UPDATE SKIP LOCKED`, so several processes never take the same job.
  - **Run**: each attempt runs in its own transaction, with the job's typed context (`db`, `emit`,
    `enqueue`).
  - **Failure**: on error, `attempts` goes up and the job runs again after a fixed delay, until
    `maxAttempts` (default 3). Then `status = 'failed'` and `last_error` holds the message.
  - **Payload**: validated before each attempt. An invalid payload fails at once, with no retries
    (spec Edge Cases).
- **Cut C1**: no schedules. **Cut C3**: no back-off policy.
- **Alternatives**: `pg-boss` has schedules and back-off built in. But enqueuing inside a Drizzle
  transaction needs an adapter, and it brings its own schema and a new dependency. Rejected for 004;
  it can be reconsidered when schedules are needed.

## R9 – Modules and the app root

- **Decision**: `defineModule({ id, config, policies, entities, operations, events, handlers, jobs })`
  returns a module whose `.configure(value)` is typed by the config schema's input type, which is
  misuse case (h) at compile time for literal values. `defineApp({ name, modules })` checks
  duplicate ids at the type level for literal ids (case (i)) and again at start. At start it parses
  every module's configuration with its schema, and checks for duplicate names and unlisted
  policies. A failure exits before serving, with the module and the field named.
  `createServer(app, { db, actorResolver })` returns the Nest application with the router and the
  worker.
- **Grouping only**: no manifest, `requires`, `owns` or `public.ts` rules. Those are specs 008–010
  and 005 (constitution III).

## R10 – Misuse catalog harness [TS-neutral]

- **Decision**: one file per case under `packages/primitives/tests/misuse/`. Each marks its
  expected error with a comment on the line before:
  `// expect-error TS2322: Type 'number' is not assignable`.
  - A harness runs the TypeScript CLI (`tsc --noEmit -p` on a catalog tsconfig), parses the
    `file(line,col): error TSnnnn: message` lines, and asserts that each case fails on its marked
    line with its code and message fragment. It also asserts no other errors. Each correct twin
    file must produce zero errors.
  - Parsing the CLI output works under TypeScript 6 and 7 alike, so this part does not depend on
    [TS].
  - Start-up cases (d, h-runtime, i-runtime, j) are ordinary tests that assert the error message.

## R11 – Real-database tests

- **Decision**: integration tests for transactions, audit, events, jobs and tenancy use
  `@testcontainers/postgresql`. Each test file gets a disposable PostgreSQL with the same pinned
  image digest as the template. They run in WSL with Docker through the existing
  `scripts/sync-wsl.sh` and `vitest.e2e.config.ts` setup, as a new e2e project for
  `packages/primitives`. This brings forward Testcontainers, which the 003 follow-ups had assigned
  to 006.

## R12 – Template version 2 (Phase 9)

These change the 003 shell. They were blocked until 003 is Done; the owner's FR-007 exception of
2026-12-08 allows them now:
- add `vendor/codebase/` and the peer and dev dependencies;
- `apps/api/src/app.ts` (the app root, with a `system` module holding the health operation, public
  policy, `GET /api/health`);
- `main.ts` uses `createServer`; remove `health.controller.ts`, `health.ts` and `app.module.ts`;
- `apps/web/src/generated/*`; the start page uses the generated client;
- `pnpm gen:api` and the check inside `typecheck`;
- the health unit test moves to an operation test, with the 503 body now the standard error
  (spec FR-015);
- `template.json` version 2, the lockfile, and the 003 hash list (T048) re-run;
- 003's end-to-end suite must still pass unchanged, apart from its health-body assertions, which
  003's own tests do not make.
