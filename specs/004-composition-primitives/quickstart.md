# Quickstart: validating spec 004

Run these after implementation. The owner recorded an exception to the 003 dependency on
2026-12-08 (spec "Dependency Status").

**Prerequisites**: the same as spec 003:
- Node.js 24 and pnpm 12.8.1;
- WSL Ubuntu with Docker for the real-database and end-to-end steps;
- the Playwright libraries from spec 003.

Run end-to-end commands in the synced copy, `~/codebase-kit` (`bash scripts/sync-wsl.sh`).

## Scenarios

**V1 – Misuse catalog (US2, FR-020, SC-001)**

Run `pnpm test` (the toolkit) on Windows and in WSL. Expected:
- every `.fail.ts` fails only on its marked lines, with its expected code and message;
- every `.ok.ts` passes;
- the start-up cases d, h, i and j report their expected messages.

**V2 – Operations on a real database (US1, FR-010, SC-003)**

Run `pnpm test:e2e primitives-db` in WSL, against the "notes" fixture on a disposable PostgreSQL.
Expected:
- create, then list, returns the record;
- invalid input gives 400 with field paths and no write;
- a handler that fails after its first write leaves no write;
- an audited success leaves exactly one audit entry, and an audited failure leaves none;
- a caller without the permission gets 403, with no write and no audit entry;
- reading a tenant entity with no organization gives 403;
- undeclared output fields are absent from the response.

**V3 – Events (US4, Q3 = A)**

Same run as V2. Expected:
- the archive operation's handler ran exactly once;
- when the handler fails, neither the archive nor the handler's write remains.

**V4 – Jobs (US5, cuts C1 and C3)**

Same run as V2. Expected:
- a job enqueued by a successful operation runs once;
- an operation that enqueues and then fails leaves no job row;
- a job that always fails ends `failed` after `maxAttempts`, with `last_error` set;
- an invalid payload fails at once with no retry;
- two workers never run the same job.

**V5 – App assembly (US6, FR-019)**

Unit and start-up tests. Expected:
- valid configuration starts the app;
- invalid configuration exits before serving, naming the module and the field;
- duplicate module ids, operation names or routes fail assembly, naming both places.

**V6 – Generated client (US3, FR-013, FR-014, SC-005)**

In the fixture app:
1. Run `codebase-gen` twice.
2. Change an output field and run `codebase-gen --check`.
3. Search the web source.

Expected:
- the two runs give byte-identical files;
- the check exits 1, naming the stale files;
- web code using the removed field fails type-checking;
- the search finds no direct request calls (SC-002).

**V7 – A new app (FR-015, FR-022, SC-006)**

```bash
node <toolkit>/packages/cli/src/main.ts new acme-portal --profile web-business
```

Then run 003's end-to-end suite (`pnpm test:e2e` in WSL). Expected:
- all 26 of 003's end-to-end tests pass;
- CI still runs exactly steps 0–9;
- `GET /api/health` is 200 when healthy and 503 with the `unavailable` body when the database is
  down;
- the start page reaches the API only through `apps/web/src/generated/api.ts`.

**V8 – Adding an operation (SC-004)**

In the fixture app, add one operation to "notes" and call it from a page, then list the
hand-written files that changed. Expected: at most 3 (the operation file, the module's list of
operations, the page); the rest is generated.

**V9 – Bootstrap evidence (FR-023, SC-008)**

Run typecheck, unit tests, Semgrep (spec 002's pinned rules) and jscpd on the toolkit and on a
fresh app. Expected: 0 high findings and 0 clones.

## Evidence

Record each command, its exit status and the date in
`specs/004-composition-primitives/evidence.md`.
