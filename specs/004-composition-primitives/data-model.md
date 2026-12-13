# Data Model: Composition Primitives (spec 004)

The records the primitives create in every app, and their rules. App entities are defined by apps
with `defineEntity` (contracts/primitives-api.md).

## Actor (in memory, per request)

Provider-neutral: it does not decide D3. 006 supplies the real resolver.

| Field | Type | Rule |
| --- | --- | --- |
| `userId` | string \| null | null for anonymous callers |
| `organizationId` | string \| null | required by `ctx.tenant(...)`, which fails with `forbidden` when it is null |
| `permissions` | ReadonlySet<string> | names like `notes.create`; `can(name)` passes only if the name is present |

## Audit entry: table `codebase_audit_entries`

One row per successful audited operation call, written in the operation's transaction. A failed
call leaves no row.

| Column | Type | Rule |
| --- | --- | --- |
| `id` | uuid | primary key, random |
| `operation` | text | `<module>.<operation>` |
| `user_id` | text null | the actor |
| `organization_id` | text null | the actor's organization; indexed |
| `subject_id` | text null | the affected record. The handler's output `id`, if any, otherwise the input `id`, otherwise null |
| `occurred_at` | timestamptz | transaction time (`now()`), not the time of insertion within it |
| `input` | jsonb | the validated input. Fields an entity marks `sensitive` are replaced with `"[redacted]"` |

Owned by the primitives runtime until the `audit-log` module is extracted in 009, which takes it
over. This is recorded as a follow-up.

## Job run: table `codebase_jobs`

| Column | Type | Rule |
| --- | --- | --- |
| `id` | uuid | primary key |
| `job` | text | `<module>.<job>` |
| `payload` | jsonb | validated on enqueue and again before each attempt |
| `actor` | jsonb null | the actor that enqueued the job (`userId`, `organizationId`, `permissions`); the job runs as this actor |
| `status` | text | `queued` → `running` → `done`, or `queued` → `running` → `queued` (retry) … → `failed` |
| `attempts` | int | starts at 0; +1 per attempt |
| `max_attempts` | int | from the job definition; default 3 |
| `run_at` | timestamptz | earliest next attempt: enqueue time, or last failure + fixed delay |
| `locked_at` | timestamptz null | set while running; a stale lock (older than 5 min) is retaken |
| `last_error` | text null | message of the last failure |
| `created_at`, `finished_at` | timestamptz | |

State changes:
- `queued` → `running`: taken with `FOR UPDATE SKIP LOCKED` where `run_at <= now()`.
- `running` → `done`: the handler's transaction committed.
- `running` → `queued`: the attempt failed and `attempts < max_attempts`.
- `running` → `failed`: the attempt failed and `attempts = max_attempts`, or the payload is invalid.

Both tables come from the primitives runtime's own migration, added to the app's migrations
folder by template version 2 (FR-022).

## Definitions (in code, not stored)

| Definition | Identity | Uniqueness checked |
| --- | --- | --- |
| Module | `id` (kebab-case) | at type level for literal ids, and at start |
| Entity | `<module>.<name>`, table `<module>_<name>` in snake case | at start |
| Operation | `<module>.<name>` | at start; also the HTTP route (method + path) |
| Policy (`can`) | permission name `<module>.<action>` | must be listed in its module (at start) |
| Event | `<module>.<name>` | at start |
| Job | `<module>.<name>` | at start |

## Error outcome (HTTP body)

| Code | Status | Retryable |
| --- | --- | --- |
| `validation` | 400 | no; `issues: [{ path, message }]` |
| `forbidden` | 403 | no |
| `not_found` | 404 | no |
| `conflict` | 409 | `retryable: true` for serialization failures and deadlocks |
| `unavailable` | 503 | yes |
| `internal` | 500 | no; the message is generic, and details are only logged |
