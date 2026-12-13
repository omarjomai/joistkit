# Concepts

## The app's shape

An app made by `joist new` is a pnpm workspace:

- `apps/api`: the server. NestJS, PostgreSQL through Drizzle, built from modules.
- `apps/web`: the web app. React and Vite, in English and Arabic (right to left).
- `packages/contracts`: shared schemas.
- `joist.checks.json`: the app's one list of checks, used by CI and by `joist verify`.

## Modules

A module is a folder directly under `apps/api/src` (and, for its pages, under `apps/web/src`). It
owns its tables and holds its entities, operations, events, jobs and policies. Other modules may
import it only through its `server/public.ts` (or `web/public.ts` on the web side). The app root
(`apps/api/src/app.ts`) lists the modules.

```ts
import { defineModule } from '@joistkit/primitives';

export const tasks = defineModule({ id: 'tasks', policies: [readTasks], entities: [task], operations: [listTasks] });
```

## Operations

An operation is a named business action: an input schema, an output schema, a policy and a
handler. Queries are served as GET, commands as POST. Routes, the API description and the web
client are generated from the operations: there are no hand-written controllers.

```ts
import { defineOperation } from '@joistkit/primitives';
import { z } from 'zod';

export const listTasks = defineOperation({
  name: 'list-tasks',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(z.object({ id: z.string(), title: z.string() })) }),
  policy: readTasks,
  handler: async ({ tenant }) => ({ items: await tenant(task).list() }),
});
```

The policy is required. It is `publicAccess`, `signedIn`, or a permission made with
`can('<module>.<action>')`. An operation runs in one transaction with the events it emits, and
writes an audit entry when its module asks for one.

## The primitives

| Primitive | What it gives |
| --- | --- |
| `defineApp` | the list of modules; start-time checks of the whole app |
| `defineModule` | a module: its entities, operations, events, jobs and policies |
| `defineEntity` | a table and its schemas; tenant entities get an `organization_id` that `ctx.tenant(...)` fills and filters |
| `defineOperation` | an operation, as above |
| `can` | a permission policy |
| `defineEvent`, `on` | an event and its handlers, run in the same transaction |
| `defineJob` | background work, queued in the transaction and retried on failure |

On the web side, `@joistkit/web-primitives` gives `defineListPage`, `defineFormPage`,
`defineDetailPage` and `slot`. Each page is typed by the generated client and shows its loading,
empty, error and no-permission states in both languages.

## The design system

`@joistkit/ds-tokens`, `ds-components` and `ds-patterns` hold the tokens, base components and page
patterns. `@joistkit/eslint-config-ds` keeps web code on them: no hex colors, no arbitrary values,
and `start`/`end` instead of `left`/`right`, so pages work right to left.

## Architecture rules and `joist verify`

Joistkit's v1 has twelve architecture rules. Each one is a check, not a guideline.

| Rule | What it says | Checked by today |
| --- | --- | --- |
| 1 | Modules import each other only through their public files | `boundaries` |
| 2 | A module writes only the tables it owns | not built yet |
| 3 | Every operation declares a policy | `typecheck-api`, `app-loads` (the graph half is not built yet) |
| 4 | Tenant data is scoped to its organization | `isolation` (the isolation suite); a static guard is not built yet |
| 5 | No hand-written routes, fetch calls or API types | `generated-current`, `lint`, `boundaries` |
| 6 | Business rules live in operations, not pages | `lint`, `boundaries` |
| 7 | Server domain code imports no HTTP or UI code | `boundaries` |
| 8 | UI uses design-system tokens and patterns | `lint` |
| 9 | No duplicated block above the threshold | `duplication` (jscpd) |
| 10 | No high-severity security finding | `security` (Semgrep) |
| 11 | Invariants that matter are database constraints too | not built yet |
| 12 | Installed module files change only at extension points | not built yet |

`joist verify` runs the whole list and writes an evidence report: one or more rows per rule
(passed, failed, could not run, or not built yet, with the spec that builds it; rules 3 and 4 have
a built part and a not-built part) and one row per check. A comment that
switches a check off is itself a failure: exceptions go into the check's configuration, where
review sees them.

## Tenant isolation

`@joistkit/primitives/testing` has `isolationSuite` and `permissionMatrix`. The suite calls every
operation as organization B's people with organization A's ids and fails if a call returns A's
data or changes A's rows. An operation without a case or a written exemption (`{ exempt: reason }`) fails the suite, so a
new endpoint cannot skip it silently. The app's `isolation` check runs it.
