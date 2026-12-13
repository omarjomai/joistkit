# Contract: `@codebase/primitives` API (server-side, Q1 = A)

These are the public signatures in outline. Types are shown as TypeScript-like prose, not code to
copy. Each primitive has one home location in the app. The locations are documented here, and
spec 005 turns them into checks.

| Primitive | Home location | Returns |
| --- | --- | --- |
| `defineApp({ name, modules })` | `apps/api/src/app.ts` | the app root |
| `defineModule({ id, config, policies, entities, operations, events, handlers, jobs, auditCommands? })` | `server/module.ts` of each module | a module; `.configure(value)` is typed by `config`; `auditCommands` audits every command unless the operation sets `audit` (constitution IV, finding C1) |
| `defineEntity({ name, columns, tenant?, sensitive? })` | `server/schema.ts` | the entity: `.table` (Drizzle), and `.schemas.insert`, `.update`, `.select` (Zod) |
| `defineOperation({ name, kind, input, output, policy, audit?, http?, handler })` | `server/operations/<name>.ts` | the operation |
| `can(permission)` | `server/policies.ts` | a policy that passes when `actor.permissions` has `permission` |
| `defineEvent({ name, payload })` | `server/events.ts` | the event |
| `on(event, handler)` | `server/events.ts` | the handler registration |
| `defineJob({ name, payload, maxAttempts?, handler })` | `server/jobs/<name>.ts` | the job |

The package also exports names that are not primitives:
- `publicAccess` and `signedIn`: policy constants;
- `createServer(app, options)`;
- `testActor(...)` and `anonymousActor`;
- the error classes `NotFound`, `Conflict` and `Unavailable`. Handlers throw these. Validation and
  forbidden errors come from the executor.

## Handler context

| Member | Available in | Meaning |
| --- | --- | --- |
| `input` | operations | parsed input, typed `z.output<input>` |
| `payload` | jobs | parsed payload |
| `actor` | operations, handlers | the caller (data-model.md); jobs get the actor that enqueued them |
| `db` | all | the current transaction |
| `tenant(entity)` | operations, handlers, jobs | queries scoped to `actor.organizationId` |
| `emit(event, payload)` | operations, handlers, jobs | `payload` typed by the event |
| `enqueue(job, payload)` | operations, handlers, jobs | `payload` typed by the job; part of the transaction |

## `createServer(app, { db, actorResolver?, worker? })`

`db` is the app's `drizzle(pool)` database, already migrated. Validates the app (start-time
checks, FR-019). Mounts the router under `/api` and starts the job worker unless `worker: false`
is set; `worker` also takes `{ pollMs, retryDelayMs, staleLockMs }`. Returns the Nest application;
closing it stops the worker. The caller runs migrations first and then calls `listen`, as the
shell's `main.ts` does.

`entityTables(app)` (not a primitive) returns every entity table by name; the generated table
barrel uses it.

## Not in 004 (Q1 = A)

- `slot`, `defineListPage`, `defineFormPage`, `defineDetailPage`: spec 004b.
- Job schedules (cut C1), nested operation calls (cut C2), and retry back-off (cut C3).
