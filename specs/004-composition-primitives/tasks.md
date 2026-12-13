---

description: "Task list for 004 Composition Primitives"
---

# Tasks: Composition Primitives

**Input**: Design documents from `specs/004-composition-primitives/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. The spec requires them: FR-020 misuse catalog, FR-021 real-database tests,
SC-001–SC-006, and constitution Principle V. Within each phase, tests come before the code they
cover.

**Organization**: Grouped by user story. Paths are relative to the repository root. Database and
end-to-end tests run in WSL in the synced copy (`bash scripts/sync-wsl.sh`, as in 003). Unit tests
and the misuse harness run on Windows and Linux.

**Answers**: Q1 = A, Q2 = A and Q3 = A, owner answers of 2026-12-08 (plan.md). A task that changes under
another answer says so.

## Markers

- **OWNER**: only the project owner does this task. An agent must not do or simulate it.
- **003 block (FR-007)**: every task from T006 onward was blocked until T001. The owner recorded
  the exception on 2026-12-08 (T001), so the block is lifted. T005 creates documents only.
- **→0NN**: a later spec changes or extends this result.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US6, from spec.md

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Clear the gates, record a baseline, and add the package to the toolkit workspace.

- [X] T001 OWNER: mark spec 003 Done by finishing its owner tasks T041, T055 and T056, or record in
  `specs/004-composition-primitives/work-log.md` an exception that allows 004 to be implemented
  first. This is the 003 block (roadmap FR-007): T006 onward waits for it.
  Done note: the owner recorded the exception on 2026-12-08 (work-log Decisions; roadmap Revision Log).
- [X] T002 OWNER: answer the three questions in `specs/004-composition-primitives/spec.md` (FR-002
  split and cuts, FR-003 delivery, FR-016 handler timing). An agent then replaces each marker with
  the answer and re-checks plan.md's "Parts Shaped by the Open Decisions". Answer before Phase 2.
  Done note: owner answered A, A, A on 2026-12-08; markers replaced in spec.md (Clarifications), plan status updated.
- [X] T003 OWNER: decide proposals P1–P3 in `specs/004-composition-primitives/spec.md`. An agent then
  edits `specs/001-v1-roadmap/spec.md` only as approved (P1 Revision Log row; P2 the 004b entry,
  dependency map and traceability). P3 is decided later, in 004b.
  Done note: P1 and P2 applied to the roadmap on 2026-12-08; P3 stays with 004b.
- [X] T004 OWNER: answer the four open spec 003 decisions, or confirm that 004 proceeds on 003's
  current state (TypeScript 6.0.3, pnpm's default release age, repository-wide `.gitignore`). [TS]
  and [AGE] change plan parts (plan.md table).
  Done note: owner confirmed 004 proceeds on 003's current state on 2026-12-08.
- [X] T005 Create `specs/004-composition-primitives/work-log.md` (resume note, decisions, timeline,
  effort log, follow-ups) and `specs/004-composition-primitives/evidence.md` (command, environment,
  exit status, date, result). This creates documents only and is not blocked by T001.
- [X] T006 Record the baseline before any change in `specs/004-composition-primitives/evidence.md`:
  - toolkit `pnpm typecheck` and `pnpm test` (003 count: 117) on Windows and in WSL;
  - 003's end-to-end suite in WSL (003 count: 26);
  - `node scripts/hash-shell.ts` (003 count: 48 lines).
- [X] T007 Create `packages/primitives/package.json`:
  - `@codebase/primitives`, version `0.1.0`, `type: module`;
  - `exports` pointing at `dist`;
  - `bin` `codebase-gen` pointing at `dist/gen/cli.js`;
  - peer dependencies `zod`, `drizzle-orm`, `pg`, `@nestjs/core`, `@nestjs/common` and `express`,
    at the template's pins.

  Also create `packages/primitives/tsconfig.build.json` (like the design-system packages), and add
  `packages/primitives` to the root `pnpm-workspace.yaml`. [Q2 = B: no package; the source goes
  into the template.]
- [X] T008 Add the root dev dependencies needed to build and test the package: the peer dependencies
  above at the template's pins, `openapi-typescript`, `openapi-fetch`, `testcontainers`,
  `@testcontainers/postgresql`, and `drizzle-zod` only if open check R4a needs it. Run
  `pnpm install`, and record any release-age exceptions pnpm adds in `evidence.md` [AGE].
  Done note: R4a settled — drizzle-orm 0.45.4 has no built-in Zod helpers; `drizzle-zod` 0.8.3 (peer `zod ^3.25 || ^4`) works with Zod 4.6.5 and is a regular dependency of the package. No release-age exceptions were needed.
- [X] T009 Move the pack-twice-and-compare logic out of `scripts/ds-release.ts` into
  `scripts/pack.ts`. Prove the refactor changes nothing: re-run `node scripts/ds-release.ts`, and
  the four design-system `.tgz` hashes must equal the ones in 003's evidence.
- [X] T010 Extend `vitest.config.ts` with a `primitives` project (`packages/primitives/tests/unit/**`
  and `tests/misuse/harness.test.ts`), and `vitest.e2e.config.ts` with
  `packages/primitives/tests/db/**/*.e2e.test.ts`.
  Done note: the unit project includes `tests/misuse/**/*.test.ts` (catalog and start-up tests too), and the root `tsconfig.json` includes the package but excludes `tests/misuse/*.fail.ts`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared types and runtime pieces every story uses: errors, actor and policies,
entities, the runtime tables, the misuse harness, and the test database.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T011 [P] Write `packages/primitives/tests/unit/errors.test.ts`: each outcome in data-model.md
  ("Error outcome") maps to its status and body. Internal errors never carry the original message.
- [X] T012 [P] Write `packages/primitives/tests/unit/policy.test.ts`. Cover:
  - `can('notes.create')` passes only with that permission;
  - `publicAccess` passes for `anonymousActor`;
  - `signedIn` needs a `userId`;
  - `testActor` builds an actor with given permissions and organization.
- [X] T013 Implement `packages/primitives/src/errors.ts`, `src/actor.ts` and `src/policy.ts` (`can`,
  `publicAccess`, `signedIn`, `anonymousActor`, `testActor`, `NotFound`, `Conflict`, `Unavailable`),
  so that T011 and T012 pass.
- [X] T014 [P] Write `packages/primitives/tests/unit/entity.test.ts`. Cover:
  - `defineEntity` builds a Drizzle table named `<module>_<name>` with `id`;
  - `tenant: true` adds a non-null `organization_id` and an index;
  - the `insert`, `update` and `select` Zod schemas validate as data-model.md says;
  - `sensitive` fields are marked.
- [X] T015 Implement `packages/primitives/src/entity.ts` so that T014 passes. First settle open check
  R4a (the Zod derivation for Drizzle 0.45.4 and Zod 4.6.5) and record the outcome in
  `work-log.md`.
- [X] T016 Write the runtime migration `packages/primitives/src/migrations/0000_codebase_runtime.sql`
  for `codebase_audit_entries` and `codebase_jobs`, exactly as in data-model.md, with indexes on
  `codebase_jobs (status, run_at)` and `codebase_audit_entries (organization_id)`.
  Done note: `codebase_jobs` also has an `actor` jsonb column, so a job runs as the actor that enqueued it (contracts/primitives-api.md); data-model.md updated.
- [X] T017 Write `packages/primitives/tests/misuse/harness.test.ts` and
  `packages/primitives/tests/misuse/tsconfig.json`. The harness runs the TypeScript CLI, parses
  `file(line,col): error TSnnnn: message`, and checks each `*.fail.ts` and `*.ok.ts` against its
  `// expect-error` markers (contracts/misuse-catalog.md). Prove it with one deliberately wrong
  sample pair, `harness-self.fail.ts` and `harness-self.ok.ts`.
- [X] T018 Write `packages/primitives/tests/db/pg.ts`, a helper that starts a disposable PostgreSQL
  through `@testcontainers/postgresql` with the template's pinned image digest and applies the
  runtime migration. Add `packages/primitives/tests/db/pg.e2e.test.ts`, which checks that both
  tables exist.

**Checkpoint**: errors, policies, entities, the runtime tables, the harness and the test database
work.

---

## Phase 3: User Story 1 - Write a business operation once, call it safely (Priority: P1) 🎯 MVP

**Goal**: Operations run validated, authorized and transactional. They are audited when asked, and
are reachable over HTTP with no hand-written controller.

**Independent Test**: quickstart V2.

- [X] T019 [P] [US1] Write `packages/primitives/tests/unit/executor.test.ts` against a fake
  transaction runner. Cover:
  - input validation errors carry field paths;
  - the policy is checked before the handler runs;
  - undeclared output fields are stripped;
  - thrown `NotFound`, `Conflict` and `Unavailable`, and unexpected errors, map per T011;
  - audited operations call the audit writer once, only on success.
- [X] T020 [US1] Implement `packages/primitives/src/operation.ts` (`defineOperation`, with `policy`
  required and no default) and `packages/primitives/src/executor.ts`:
  - validate, check the policy, open a transaction, run the handler, parse the output;
  - insert the audit entry in the same transaction;
  - map PostgreSQL 23505, 40001 and 40P01, and connection errors (research R5).

  T019 must pass.
- [X] T021 [US1] Implement `ctx.tenant(entity)` in `packages/primitives/src/executor.ts`. Its query
  helpers always filter on `organization_id = actor.organizationId`, and it fails with `forbidden`
  when the organization is null.
- [X] T022 [P] [US1] Write `packages/primitives/tests/unit/router.test.ts`. Cover:
  - routes follow the convention in contracts/http-api.md (query → GET with query string, command
    → POST with body, the `http` override);
  - non-flat query inputs fail at build time;
  - error bodies and statuses;
  - 204 for void output.
- [X] T023 [US1] Implement `packages/primitives/src/router.ts` (an Express router built from the
  operation registry) and `packages/primitives/src/server.ts` (`createServer`: mount under `/api`,
  take an `actorResolver` with `anonymousActor` as the default), so that T022 passes.
- [X] T024 [US1] Create the "notes" fixture module, a toolkit test only, never in the template:
  - `packages/primitives/tests/fixture/notes/server/schema.ts`: entity `note`, tenant-scoped, with
    a `sensitive` field;
  - `server/policies.ts`;
  - `server/operations/create-note.ts`, `list-notes.ts` and `archive-note.ts` (archive is audited);
  - `server/module.ts`;
  - `packages/primitives/tests/fixture/app.ts`, the fixture app root.
  Done note: the fixture also has `import-notes` (audited; inserts one by one, so a duplicate slug fails after the first write) and an `activity` entity written by the event handler and the job; `create-note` is audited so the sensitive field's redaction is tested. Fixture tables are created from the entities with `drizzle-kit/api` (`drizzle-kit` 0.31.11, toolkit dev dependency).
- [X] T025 [US1] Write `packages/primitives/tests/db/operations.e2e.test.ts` (quickstart V2) on the
  fixture over HTTP. Cover:
  - create, then list;
  - invalid input gives 400 with paths;
  - a handler that fails after its first write leaves nothing;
  - an audited success gives exactly one audit row, and an audited failure gives none;
  - a missing permission gives 403, with no write and no audit;
  - a tenant read with no organization gives 403;
  - the `sensitive` field is absent from the response and redacted in the audit input.
  Done note: the conflict case is a real unique violation (finding G2). A serialization failure (40001) cannot occur at the executor's READ COMMITTED level, so it is covered by the unit mapping test only.
- [X] T026 [P] [US1] Write the US1 misuse cases in `packages/primitives/tests/misuse/`:
  - a: `no-policy.fail.ts` and `.ok.ts`;
  - b: `wrong-output.fail.ts` and `.ok.ts`;
  - c: `undeclared-input.fail.ts` and `.ok.ts`;
  - j: `tenant-without-org.startup.test.ts`.
  Done note: case b's error is reported on the `handler` line (the whole return type is checked) and names the field; the marker says so.

  Each must pass the harness (contracts/misuse-catalog.md).

**Checkpoint**: US1 works on a real database. This is the MVP of the primitives.

---

## Phase 4: User Story 2 - Wrong compositions fail before they run (Priority: P1)

**Goal**: The catalog infrastructure and the cases that need only US1. The cases that need later
stories are added in those stories (e, f in US4; g in US5; h, i in US6; k, l in US3). T061 checks
that the catalog is complete.

**Independent Test**: quickstart V1 for the cases present so far.

- [X] T027 [US2] Write `packages/primitives/tests/misuse/catalog.test.ts`. It reads
  `specs/004-composition-primitives/contracts/misuse-catalog.md`, extracts the case letters a–l,
  and fails for any case with no file. Mark cases not yet written as pending with `it.todo`. T061
  makes the test strict.
  Done note: `scripts/sync-wsl.sh` now also copies `specs/004-composition-primitives/contracts/`, so the catalog test runs in WSL.
- [X] T028 [US2] Write case d, `packages/primitives/tests/misuse/unlisted-policy.startup.test.ts`: an
  operation using `can('notes.purge')` that its module does not list fails app assembly with
  "policy notes.purge is not listed in module notes". Implement that check in
  `packages/primitives/src/app.ts` (the first slice of US6's assembly checks).

**Checkpoint**: the catalog runs on Windows and Linux, and cases a–d and j pass.

---

## Phase 5: User Story 3 - The web app talks to the API only through a generated client (Priority: P1)

**Goal**: `codebase-gen` writes the OpenAPI description, the typed client and the table barrel,
deterministically, with a `--check` mode.

**Independent Test**: quickstart V6.

- [X] T029 [P] [US3] Write `packages/primitives/tests/unit/gen-openapi.test.ts`. On the fixture app:
  - every operation appears with its `operationId`, method and path;
  - input and output schemas are present;
  - public operations have `security: []` and others have `x-codebase-policy`;
  - two runs give byte-identical output with sorted keys.
- [X] T030 [US3] Implement `packages/primitives/src/gen/openapi.ts` (OpenAPI 3.1 from
  `z.toJSONSchema`, contracts/http-api.md), so that T029 passes.
- [X] T031 [US3] Implement `packages/primitives/src/gen/client.ts`. It runs `openapi-typescript` on
  the description, writes `api.ts` with the types plus `createApiClient` (`openapi-fetch`), and
  formats the output deterministically. [TS]: under TypeScript 7 this needs a separate TS 6
  install (research R7).
  Done note: openapi-typescript 7.13.0 declares a `typescript ^5` peer but runs correctly on TypeScript 6.0.3 (row 14).
- [X] T032 [US3] Implement `packages/primitives/src/gen/schema.ts`, which writes a barrel that
  re-exports every entity table. Settle open check R4b (drizzle-kit reads the barrel) on the
  fixture, or use the research fallback, and record the outcome in `work-log.md`.
  Done note: R4b settled (work-log, evidence row 15): the barrel calls `entityTables(app)`, a new non-primitive export.
- [X] T033 [US3] Implement `packages/primitives/src/gen/cli.ts` (`codebase-gen` and
  `codebase-gen --check`: load the built app root, write or compare the three files, name each
  stale file, exit codes as in contracts/http-api.md).
  Done note: also `--primitives-import`, so the barrel can import the package from a source path (the fixture). The CLI is tested through `runGen` with an injected loader; the built `codebase-gen` binary is exercised in Phase 9 on the template.
- [X] T034 [US3] Write `packages/primitives/tests/unit/gen-check.test.ts`. Cover:
  - `--check` exits 0 on fresh output;
  - after an output field is changed, `--check` exits 1 naming the stale files;
  - two generations are byte-identical (SC-005).
- [X] T035 [US3] Create a minimal fixture web module at
  `packages/primitives/tests/fixture/web/notes-client.ts`, using the generated client, and write
  misuse cases k (`client-wrong-input.fail.ts` and `.ok.ts`) and l
  (`client-undeclared-field.fail.ts` and `.ok.ts`). Add a test asserting that the fixture web
  source contains no `fetch(` or `XMLHttpRequest` (SC-002).
  Done note: the SC-002 test also checks that hand-written web files declare no API types.

**Checkpoint**: the generated client is the only path from web code to operations.

---

## Phase 6: User Story 4 - React to something that happened (Priority: P2)

**Goal**: Typed events and handlers, run inside the emitting operation's transaction [Q3].

**Independent Test**: quickstart V3.

- [X] T036 [P] [US4] Write `packages/primitives/tests/unit/events.test.ts`. Cover:
  - `defineEvent` validates payloads;
  - `on` registers handlers in order;
  - `emit` from an operation runs the handlers in the same transaction runner, in order;
  - a handler error aborts the operation.
- [X] T037 [US4] Implement `packages/primitives/src/event.ts` (`defineEvent`, `on`) and the dispatch
  in `packages/primitives/src/executor.ts`, so that T036 passes. [Q3 = B: an outbox write plus a
  dispatcher in the worker instead.]
  Done note: dispatch lives in `createContext` (executor.ts); assembly also refuses a handler whose event no module lists.
- [X] T038 [US4] Add the `note.archived` event and a handler that writes a marker row to the
  fixture (`packages/primitives/tests/fixture/notes/server/events.ts`). Write
  `packages/primitives/tests/db/events.e2e.test.ts` (quickstart V3): the handler runs once on
  success, and nothing remains when the handler fails.
- [X] T039 [P] [US4] Write misuse cases e (`emit-wrong-payload.fail.ts` and `.ok.ts`) and f
  (`on-unknown-event.fail.ts` and `.ok.ts`) in `packages/primitives/tests/misuse/`.

---

## Phase 7: User Story 5 - Run work in the background (Priority: P2)

**Goal**: Typed jobs, enqueued in the transaction, run by a worker with retries. Schedules are cut
(C1), and so is back-off (C3).

**Independent Test**: quickstart V4.

- [X] T040 [P] [US5] Write `packages/primitives/tests/unit/jobs.test.ts`. Cover:
  - `defineJob` defaults (`maxAttempts` 3);
  - payload validation;
  - `enqueue` typing at runtime;
  - an invalid payload is failed with no retry.
- [X] T041 [US5] Implement `packages/primitives/src/job.ts` (`defineJob`, `ctx.enqueue`, which
  inserts into `codebase_jobs` in the current transaction) and `packages/primitives/src/queue.ts`:
  - the worker polls every second with `FOR UPDATE SKIP LOCKED`;
  - one transaction per attempt;
  - a fixed retry delay;
  - `failed` with `last_error` at `max_attempts`;
  - a stale lock is retaken after 5 minutes.
  Done note: the worker's poll interval, retry delay and stale-lock age are options; `createServer` stops the worker when the Nest app closes. The jobs test drives `JobWorker` directly with short intervals.

  Start the worker in `createServer` unless `worker: false`.
- [X] T042 [US5] Add a fixture job `notes.reindex`, enqueued by `archive-note`, plus a job that
  always fails (`packages/primitives/tests/fixture/notes/server/jobs/`). Write
  `packages/primitives/tests/db/jobs.e2e.test.ts` (quickstart V4). Cover:
  - a job enqueued by a successful operation runs once;
  - enqueuing then failing leaves no row;
  - a job that always fails ends `failed` with `last_error`;
  - an invalid payload fails at once;
  - two workers on one database never run the same job.
  Done note: the failing job and the invalid payload are inserted into `codebase_jobs` directly by the test, so no extra fixture operation is needed.
- [X] T043 [P] [US5] Write misuse case g (`enqueue-wrong-payload.fail.ts` and `.ok.ts`) in
  `packages/primitives/tests/misuse/`.
- [X] T044 OWNER: size checkpoint. If the logged hours for Phases 2–7 are over 7 engineer-days,
  decide whether to apply the prepared next cut (research R1). Record the decision in `work-log.md`
  before Phase 8.
  Done note: owner decision on 2026-12-08: continue, no cut (jobs were already done); hours are logged in T062.

---

## Phase 8: User Story 6 - Assemble an app from modules (Priority: P3)

**Goal**: Module grouping, typed configuration, and start-time assembly checks.

**Independent Test**: quickstart V5.

- [X] T045 [P] [US6] Write `packages/primitives/tests/unit/assembly.test.ts`. Cover:
  - valid configuration assembles;
  - invalid runtime configuration fails, naming the module and the field;
  - duplicate module id, operation name, event name, job name or route fails, naming both places;
  - a query operation with a non-flat input fails.
- [X] T046 [US6] Implement `packages/primitives/src/module.ts` (`defineModule`, `.configure` typed by
  the config schema's input type) and finish `packages/primitives/src/app.ts` (`defineApp` with the
  literal duplicate-id type check, and the start-time checks), so that T045 passes.
  Done note: `defineApp` checks literal duplicate ids with an intersection type; `assemble()` runs the start-time checks once per app and caches the registry. `defineModule` also takes `auditCommands` (finding C1).
- [X] T047 [P] [US6] Write misuse cases h (`bad-config.fail.ts` and `.ok.ts`, plus
  `bad-config.startup.test.ts`) and i (`duplicate-module.fail.ts` and `.ok.ts`, plus
  `duplicate-module.startup.test.ts`) in `packages/primitives/tests/misuse/`.
  Done note: the paired files share their definitions through `tests/misuse/shared.ts`, so each pair differs only in the misuse (jscpd).

---

## Phase 9: Template version 2 (US3, FR-015, FR-022)

**Purpose**: New apps get the primitives, the generated client and the health operation. These
tasks change 003's template, so they also need T001.

- [X] T048 [US3] Implement `scripts/primitives-release.ts` [Q2]. It builds `packages/primitives` and
  uses `scripts/pack.ts` to pack it twice and compare the bytes. It vendors the result as
  `templates/web-business/vendor/codebase/codebase-primitives-<version>.tgz`, and checks that
  `templates/web-business/template.json` has `primitives` equal to the package version. Run it.
  Done note: the script copies `src/migrations/*.sql` into `dist/migrations/` before packing; `codebase-primitives-0.1.0.tgz` sha256 058f0a74…946c.
- [X] T049 [US3] Update the template's dependency files:
  - `templates/web-business/apps/api/package.json`: add the vendored primitives;
  - `templates/web-business/apps/web/package.json`: add `openapi-fetch`;
  - the template root `package.json`: add `openapi-typescript`, the `gen:api` script, and
    `typecheck` that runs `codebase-gen --check` first;
  - `templates/web-business/template.json`: `version: "2"`, `primitives`, and the substitute list
    if needed.
  Done note: `openapi-typescript` and `drizzle-kit` are `apps/api` dev dependencies (where `codebase-gen` and drizzle-kit run), not root ones; the root has `gen:api`, and `typecheck` builds the API and runs `gen:check` first. The web app drops `@app/contracts` and `zod`. The template workspace sets `allowBuilds: esbuild: false`. `template.json` keeps its substitute list.
- [X] T050 [US3] Create `templates/web-business/apps/api/src/app.ts` (`defineApp` with a `system`
  module) and `templates/web-business/apps/api/src/system/` (the `health` operation: `publicAccess`,
  `query`, `http: GET /api/health`, output `{status, database}`; it throws `Unavailable` when the
  database or migrations are not ready). Change `apps/api/src/main.ts` to: migrate,
  `createServer(app)`, listen. Keep the 003 messages ("Migrations: N applied…", "APP_PORT … is
  already in use", "Cannot migrate the database at DATABASE_URL=…"). Delete `health.controller.ts`,
  `health.ts` and `app.module.ts`.
  Done note: the module is at `apps/api/src/system/server/{module.ts,operations/health.ts}` (home locations); the app root's name is the fixed `app`, so no generated file needs substitution. `db.ts` loses the Nest injection tokens; start-up assembly errors print `Cannot start: <message>`.
- [X] T051 [US3] Add the runtime migration to `templates/web-business/apps/api/drizzle/` (journal
  entry included), and a `drizzle.config.ts` pointing at `src/generated/schema.ts`.
  Done note: also `apps/api/drizzle/meta/0000_snapshot.json` (the empty schema, fixed id), so `db:generate` diffs entities from an empty start; `drizzle.config.ts` imports `drizzle-kit`, now an API dev dependency.
- [X] T052 [US3] Generate `templates/web-business/apps/web/src/generated/openapi.json` and
  `api.ts`, and change `apps/web/src/start-page.tsx` to call `/api/health` through
  `createApiClient`. Replace `apps/api/test/health.test.ts` with an operation test for 200 and for
  503 `unavailable`, and update `apps/web/test/start-page.test.tsx` for the new 503 body (the same
  three states, both languages).
  Done note: the start page calls `createApiClient(window.location.origin)`; the generated client calls the global `fetch` at request time, so the unit tests' stubs apply. The files were generated in a fresh shell in WSL (`pnpm gen:api`) and copied back.
- [X] T053 [US3] Run `node scripts/template-lock.ts` to refresh the template lockfile. Update
  `packages/cli/tests/template-versions.test.ts` for `primitives`, and update 003's
  `specs/003-app-shell-workspace/contracts/shell-layout.md` health row only after the owner
  approves editing a 003 file. Until then, record the needed edit in `work-log.md` follow-ups.
  Done note: owner approved the 003 contract edit on 2026-12-08; only the `GET /api/health` row of `specs/003-app-shell-workspace/contracts/shell-layout.md` changed. `template-versions.test.ts` also checks that the template's first migration equals the package's. The 003 end-to-end tests changed where template version 2 changes behaviour: the first start now applies 1 migration (shell-container, shell-local), and the CI-failure test breaks the new health test's assertion (shell-ci).
- [X] T054 [US3] In WSL, run the full end-to-end suite on template version 2 (`bash
  scripts/sync-wsl.sh && pnpm test:e2e`). Expected: 003's 26 tests and 004's database tests pass,
  and CI still runs exactly steps 0–9 (SC-006). Add one assertion to
  `packages/cli/tests/shell-container.e2e.test.ts`: with the database stopped after start,
  `/api/health` gives 503 with the `unavailable` body.
  Done note: the first full run found one real defect (evidence row 28): the app exited when the database stopped after start. Fixed with a pool error listener in the template's `db.ts`; the final run passed 46 of 46 (row 32).

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T055 [P] Measure SC-004 (quickstart V8): add one operation to the fixture's "notes" and call
  it from the fixture web module. List the hand-written files changed (at most 3) in
  `evidence.md`.
- [X] T056 [P] Run `node scripts/hash-shell.ts` on Windows and in WSL for template version 2, and
  record that the two outputs are identical (SC-005 for the shell).
- [X] T057 [P] Update the root `README.md` (the primitives package, `primitives-release`, and the
  release order including primitives) and `templates/web-business/README.md` (`gen:api`, where the
  generated files live, and that they are never edited by hand).
- [X] T058 Bootstrap evidence (FR-023, SC-008): `pnpm typecheck` and `pnpm test` on Windows and
  Linux, Semgrep with `benchmark/config/semgrep-rules.yml`, and jscpd with
  `benchmark/config/jscpd.json`, on `packages/`, `templates/` and `scripts/` and on a fresh app.
  Record everything in `evidence.md`.
  Done note: Semgrep 0 high on both (1 medium, the open 003 release-age question). jscpd on the toolkit leaves 6 clones, all in generated clients or the byte-identical migration copy; 0 with those excluded, and 0 on a fresh shell (rows 26, 27, 36).
- [X] T059 Record the follow-ups in `specs/004-composition-primitives/work-log.md`:
  - 004b: web primitives and page patterns;
  - 005: location checks for the 12 primitives, the rule 5 ESLint ban on direct request calls,
    and `codebase-gen --check` in `verify`;
  - 006: the real `ActorResolver` (D3), the tenant isolation template, and job schedules (cut C1)
    if invitation expiry needs them;
  - 006 or 007: nested operation calls (cut C2), if needed;
  - 009: `codebase_audit_entries` moves to the `audit-log` module;
  - retry back-off (cut C3) when a consumer needs it.
- [X] T060 Clean up in WSL: remove every container, volume, image and scratch folder made by
  Testcontainers and the end-to-end runs. Confirm that no Testcontainers reaper container
  (`testcontainers-ryuk-*`) is left, and that the owner's other local containers are untouched.
- [X] T061 Make `packages/primitives/tests/misuse/catalog.test.ts` strict (no `it.todo`), and run the
  whole catalog on Windows and Linux. All 12 cases must pass with their expected errors (SC-001).
  Done note: strict since Phase 8; passed on Windows (row 31) and Linux (row 30). Final codes are recorded in contracts/misuse-catalog.md.
- [ ] T062 OWNER: log the hours for 004 in the effort log of `work-log.md`, and compare them with
  size M (10 days or less, SC-007).

---

## Dependencies & Execution Order

### Gates

- **T001** (OWNER, the 003 block): blocks T006–T061.
- **T002** (OWNER, Q1–Q3): before Phase 2. Answers other than A change the tasks marked [Q1],
  [Q2] and [Q3].
- **T003**: does not block code.
- **T004**: before T008, because the release-age window decides the dependency exceptions.
- **T044** (OWNER): size checkpoint before Phase 8.
- **T062** (OWNER): last.

### Phases

- **Phase 2** needs Phase 1, and blocks every story.
- **US1** (Phase 3) is the MVP. **US2** (Phase 4) needs US1.
- **US3** (Phase 5) needs US1.
- **US4** and **US5** (Phases 6 and 7) need US1, and can run in parallel with each other and with
  US3: separate files, with only the dispatch hook added to `executor.ts`. T037 and T041 both touch
  `executor.ts` or `server.ts`, so they run one after the other.
- **US6** (Phase 8) needs US1. T028 already added the first assembly check.
- **Phase 9** needs US1–US6 and T001.
- **Polish** comes last.

### Dependencies on later specs (→0NN)

| Spec | Takes over |
| --- | --- |
| 004b | `slot` and the page primitives |
| 005 | Locations, rule 5 ban, `verify` |
| 006 | Real actor, tenant template, schedules |
| 009 | Audit table to the `audit-log` module |

## Parallel Opportunities

- **Phase 2**: T011, T012 and T014, then T016–T018 while T013 and T015 are in progress.
- **US1**: T019 and T022, then T026.
- **US3, US4 and US5**: in parallel after US1, apart from `executor.ts` and `server.ts`.
- **Polish**: T055, T056 and T057.

## Implementation Strategy

### MVP first

T001–T004 (OWNER), then Phases 1–3, then quickstart V2. Operations work end to end on a real
database.

### Incremental delivery

US1 → US2 (catalog) → US3 (client) → US4 and US5 → US6 → template version 2 → Polish. Each step
keeps the toolkit's unit tests and the misuse catalog green.

### Size

9.5 engineer-days planned (research R1). T044 is the checkpoint. The prepared next cut moves
`defineJob` (Phase 7) out of 004.
