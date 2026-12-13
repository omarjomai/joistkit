# Contract: `codebase-check constraints <api-folder>` (rule 11)

The command runs from the app root: `pnpm exec codebase-check constraints apps/api [--report <file>]`.

It uses the common output of 005's check programs:
- one readable line per finding;
- exit 0 when clean, 1 when a finding fails, 2 when it could not run;
- with `--report`, it writes the findings file `{ findings[], error? }`.

## Inputs

| Input | What the command does with it |
| --- | --- |
| `<api-folder>/dist/app.js` | Takes its default export (the app definition). The build comes from the `typecheck-api` entry. Before loading it, the program checks that the build is current (below). |
| `<api-folder>/src/**/*.ts` except `<api-folder>/src/generated/**`, and `<api-folder>/dist/**/*.js` | Only their modification times, for the build check. The generated files are left out: `pnpm gen:api` rewrites them after it builds, from the built app, and `generated-current` checks their content. The program does not read them. |
| `<api-folder>/drizzle/` | Applies the migrations in `meta/_journal.json` order. Each `.sql` file is split on `--> statement-breakpoint`, and all of them run in one transaction. |
| `<api-folder>/drizzle/meta/*_snapshot.json` | Uses the latest snapshot for part B. |
| `drizzle-orm`, `drizzle-kit/api`, `@electric-sql/pglite` | Resolves them from `<api-folder>/package.json` [UNPROBED; fallback: the packaging research R6 probed]. |

## Part A: declared against applied

1. **Declared.** Walk every module's entities (a configured module is unwrapped through `.module`).
   For each table, read its columns, NOT NULL, unique, primary key and foreign keys.
2. **Applied.** Start PGlite (PostgreSQL 17.5) and apply the migrations. Then read `pg_attribute`,
   `pg_constraint` (validated and enforced rows only) and `pg_index` (a total, valid unique index on
   plain columns counts as unique). On PostgreSQL 18 and newer, NOT NULL counts only through a
   validated `contype 'n'` row.
3. **Compare.** Every declared item that the database lacks is one finding (data-model.md,
   "Declared invariant").
4. **Migrations that fail.** A migration that fails on an empty database is a `migration` finding
   at its file and statement line.

## Part B: drift (on by default, FR-008)

- Run `generateDrizzleJson` for the entity tables, using the id of the latest snapshot.
- Run `generateMigration` from the latest snapshot to that result.
- Each statement it returns is one `drift` finding: `db:generate would write: <statement>`.
- Before the call, both TTY flags are set to false. drizzle-kit's "Interactive prompts require a
  TTY" rejection becomes a finding. The program never waits for input.

## Messages

One example line:

```text
apps/api/src/tasks/server/schema.ts:12  rule 11  entity tasks.task, field projectId: declared a reference, but the migrations do not create the constraint: <what the database has>. Run `pnpm gen:api` and `pnpm --filter @app/api db:generate`, or restore the edited migration.
```

- A finding names the entity and the field where the finding concerns one; otherwise it names the
  table, and the migration file where there is one (FR-007; data-model.md, "Finding of the
  constraints program"):
  - a field finding (`column`, `required`, `organization`, `unique`, `reference`): the entity, the
    field, the column and the table;
  - a `table` or `primary-key` finding: the entity and the table;
  - a `migration` finding: the migration file and the failing statement's line, and the table when
    the statement names one;
  - a `drift` finding: `db:generate would write: <statement>`, which names the table.
- Paths are relative to the app root, with forward slashes.
- No absolute path appears in a message or in the `error`.
- Findings are sorted by file, line, entity, field, kind and message.

## Could not run (exit 2, `error` set)

- `dist/app.js` is missing or cannot be loaded.
- **The build is stale**: the newest `.ts` file under `<api-folder>/src`, excluding
  `<api-folder>/src/generated/**`, is newer than the newest `.js` file under `<api-folder>/dist`
  (modification times). The error reads `the API build is older than its source; build it first
  (pnpm typecheck)`. Right after `pnpm gen:api`, which builds and then rewrites the generated
  files, the build is not stale.
- PGlite is not installed.
- The journal or a snapshot cannot be read.
- drizzle-kit fails for any reason other than a pending change.

A missing or stale build is never "passed" (spec Edge Cases). In CI and in verify, the `needs`
chain (`app-loads`, which needs `typecheck-api`) builds first. A subset run such as
`node scripts/checks.mjs constraints` adds no `needs`, so after a source change it reads "could not
run" until the API is built again (`pnpm typecheck`, or
`node scripts/checks.mjs build-contracts typecheck-api constraints`).

## Limits (README)

- PGlite is not the production engine. The end-to-end step on `postgres:17` stays the proof that
  migrations run there.
- A migration that needs an extension, a role or existing data fails as "does not apply to an empty
  PostgreSQL". There is no configuration for that yet.
- Only entity tables are compared. The two runtime tables of migration 0000 are applied but not
  compared.
- CHECK constraints and composite keys cannot be declared yet, so they are not compared. Spec 006
  adds `defineEntity`'s `unique: [[…]]` option (primitives 0.3.0); whichever of 005b and 006 lands
  second makes the declared reader read it, with a test (cross-spec note).
- Constraint triggers written by hand in a migration (spec 006 uses two) are applied but not
  compared; module tests prove them.
- Two snapshots with one parent after a branch merge are not caught.

## Run time

10 s or less on a new app, on Windows and on Linux (SC-003), measured on a built app (the build
itself is the `typecheck-api` entry's time). Research measured 2.2 to 6 s, of which
1.3 to 3.2 s is starting PGlite.
