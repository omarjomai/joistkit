# Implementation Plan: Composition Primitives

**Branch**: `004-composition-primitives` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-composition-primitives/spec.md`

**Status**: In progress. Started while 003 awaits its owner tasks; the owner recorded an exception
to roadmap FR-007 on 2026-12-08, so implementation has started.

The owner answered option A for the three spec questions on 2026-12-08:
- **[Q1]** FR-002: split the web primitives into 004b, with cuts C1–C3;
- **[Q2]** FR-003: a vendored primitives package;
- **[Q3]** FR-016: handlers run inside the operation's transaction.

It also marks the parts that depend on three of the four unanswered spec 003 decisions:
- **[TS]**: the TypeScript version;
- **[AGE]**: the pnpm release-age window;
- **[IGN]**: the scope of the root `.gitignore`.

## Summary

Add `packages/primitives` (`@codebase/primitives`) to the toolkit. It holds the 8 server-side
primitives (`defineApp`, `defineModule`, `defineEntity`, `defineOperation`, `can`, `defineEvent`,
`on`, `defineJob`), an operation executor, an HTTP router built from the operation registry, a
small PostgreSQL job queue, and the `codebase-gen` generator. The generator writes the OpenAPI
3.1 description, the typed web client and the Drizzle table barrel.

Proof comes from three sources:
- a misuse catalog of 12 type-level and start-up cases, checked by a TypeScript-CLI harness;
- a "notes" fixture module with real-database tests (Testcontainers);
- template version 2 of the 003 shell.

Template version 2 vendors the package and converts the hand-written health controller and fetch
into a public `system.health` operation and a generated client. It keeps `GET /api/health`
(200/503) and CI steps 0–9.

## Technical Context

**Language/Version**: TypeScript with `strict: true`. The toolkit source uses erasable syntax only
(Node 24 type stripping for scripts). The primitives package is compiled with `tsc` for packing, as
in 003's `ds-release`.
- **[TS]**: the shell is on TypeScript 6.0.3 (003, an open owner question).
- The misuse harness parses `tsc` CLI output, so it works under 6 or 7.
- `openapi-typescript` needs the TS 6 JS API. Under TS 7 it needs a separate TS 6 install
  (research R7).

**Primary Dependencies**:
- **Peers** (pinned by the template): Zod 4.6.5, Drizzle ORM 0.45.4, `pg` 8.23.1,
  `@nestjs/core` and `@nestjs/common` 12.2.0, `express` 5.3.0.
- **New**, pinned at implementation:
  - `drizzle-zod` (only if open check R4a needs it);
  - `openapi-typescript` (start 7.13.0) and `openapi-fetch` (start 0.17.0);
  - `testcontainers` and `@testcontainers/postgresql`, for toolkit tests only.
- **[AGE]**: new packages may need release-age exceptions, recorded in evidence as in 003.

**Storage**: PostgreSQL 17 (the template's pinned image). New runtime tables:
`codebase_audit_entries` and `codebase_jobs` (data-model.md).

**Testing**:
- Vitest unit tests: the executor, policies, assembly checks, the generator's determinism.
- The misuse catalog harness, which runs the `tsc` CLI.
- Real-database integration tests with Testcontainers, in WSL.
- 003's shell end-to-end suite, run on template version 2.

**Target Platform**: as 003. The toolkit's unit tests and harness run on Windows and Linux. The
database and end-to-end tests run in WSL with Docker.

**Project Type**: A library package plus a code generator, inside the existing toolkit workspace,
and a template update.

**Performance Goals**:
- The executor adds at most 5 ms per operation, excluding the handler and the database.
- `codebase-gen` takes under 10 s for the fixture.
- A job worker poll costs one indexed query per second.

**Constraints**:
- Apps build and run without the toolkit: vendored package, generator inside the app.
- Generation is deterministic.
- No hand-written per-operation request code.
- No `any` in public signatures.
- CI step list unchanged.
- No secrets.
- Benchmark kit untouched.
- 003 spec files unchanged without owner approval; the template changes only in Phase 9
  (template version 2), under the FR-007 exception.

**Scale/Scope**: 8 primitives, 1 runtime package, 1 generator, 2 runtime tables, 12 misuse cases,
1 fixture module (3 operations, 1 event, 1 job), template version 2. Estimate: 9.5 engineer-days
(research R1, size M).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies how | Status |
| --- | --- | --- |
| I. Executable Rules | Misuse is a type error or a start-up failure, with a test per case. The generated-client staleness is a failing check inside `typecheck`. The vendored package is lockfile-pinned. | Pass |
| II. Compose Modules | Delivers 8 of the 12 primitives with fixed home locations. No hand-written controllers: one router built from definitions, plus generated OpenAPI and client. Business rules live in operation handlers. Location enforcement is spec 005's. | Pass (4 primitives in 004b under Q1 = A) |
| III. Module Contracts | `defineModule` groups definitions only. Manifest, `requires`, `owns` and `public.ts` are specs 005 and 008–010. The "notes" fixture is a toolkit test, not an extracted module. | Pass (scoped) |
| IV. Secure by Default | The policy is required by type, with no public default. The policy is checked before any read or write. One transaction per operation. Audit option and record. Tenant helper refuses a missing organization. Zod validation on input and output. Errors leak no internals. The actor is provider-neutral, and sign-in is 006 (D3). The full isolation proof is 006 (rule 4). | Pass |
| V. Verified Before Done | Bootstrap evidence for the toolkit and a fresh app (FR-023). Real-database tests. Screen states: unchanged in 004, because the start page is the only screen and keeps 003's tested states. Page states belong to 004b. | Pass |
| VI. Toolkit, Not Runtime | The runtime is vendored into each app and lockfile-pinned. `codebase-gen` runs from the app. The app builds and runs without the toolkit (003's independence test re-run on version 2). | Pass [Q2] |
| VII. Measured | No change to the benchmark kit. | Pass |
| VIII. Prove Reuse First | Cuts C1–C3 defer features to their first consumer. The size is checked against M, and the split is proposed rather than growing 004. **Exception**: Phase 1 is running under the G0 exception recorded for 003, and 004 itself is blocked by FR-007 until 003 is Done. | Justified (see Complexity Tracking) |
| Stack table | Zod, Drizzle, NestJS, REST + OpenAPI with a generated TypeScript client, Testcontainers PostgreSQL: all as written. | Pass |

**Post-design re-check**: pass. The design added no service. The added dependencies (OpenAPI type
generator and fetch client, Testcontainers, possibly `drizzle-zod`) are the stack table's own
tools. The job queue is about 150 lines on PostgreSQL, used instead of a new dependency. The two
policy constants are not primitives: they are values of the `policy` field.

## Parts Shaped by the Open Decisions

| Plan part | Q1 = B (all 12) | Q2 = B (copied source) | Q3 = B (outbox) | [TS] = 7.0.2 | [AGE] = 7-day window | [IGN] = scoped |
| --- | --- | --- | --- | --- | --- | --- |
| Primitives package (R2–R9) | adds 4 web primitives and page patterns; 15.75–17.75 days | no release script; the template holds the source | outbox table and dispatcher, +1 day | unchanged | more exceptions | unchanged |
| Misuse catalog (R10) | adds page cases | unchanged | unchanged | unchanged (CLI parsing) | — | — |
| Generator (R7) | page generation | runs from the app's copy | unchanged | separate TS 6 install, +0.25 day | exceptions for the generator's dependencies | unchanged |
| Jobs (R8) | schedules back in scope | unchanged | dispatcher reuses the worker | unchanged | — | — |
| Template version 2 (R12) | page examples | `packages/primitives/` copied into the app | unchanged | unchanged | `minimumReleaseAge` set | unchanged |
| Real-database tests (R11) | unchanged | unchanged | at-least-once and idempotency tests | unchanged | Testcontainers exceptions | unchanged |
| Committed generated files | — | — | — | — | — | unaffected: only `apps/*/src/generated/` is committed, and the toolkit's `dist/` is never committed |

## Project Structure

### Documentation (this feature)

```text
specs/004-composition-primitives/
├── spec.md
├── plan.md              # this file
├── research.md          # R1–R12
├── data-model.md
├── quickstart.md        # V1–V9
├── contracts/
│   ├── primitives-api.md
│   ├── http-api.md
│   └── misuse-catalog.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

Built during implementation (started 2026-12-08 under the owner's FR-007 exception).

```text
packages/primitives/                     # [Q2] @codebase/primitives (vendored into apps)
├── package.json                         # peers: zod, drizzle-orm, pg, @nestjs/core, @nestjs/common, express
├── tsconfig.build.json
├── src/
│   ├── index.ts                         # the 8 primitives, policy constants, createServer, errors
│   ├── entity.ts  operation.ts  policy.ts  event.ts  job.ts  module.ts  app.ts
│   ├── executor.ts                      # validate → policy → tx → handler → events → output → audit
│   ├── router.ts                        # registry → Express router under /api, error mapping
│   ├── queue.ts                         # codebase_jobs worker (SKIP LOCKED)
│   ├── server.ts                        # createServer
│   ├── migrations/                      # SQL for codebase_audit_entries and codebase_jobs
│   └── gen/                             # codebase-gen: openapi, client, schema barrel, --check
└── tests/
    ├── unit/                            # executor, router, assembly, generator determinism
    ├── misuse/                          # *.fail.ts, *.ok.ts, *.startup.test.ts, harness.test.ts
    ├── fixture/notes/                   # "notes" module + fixture app (toolkit test only)
    └── db/*.e2e.test.ts                 # Testcontainers: transactions, audit, events, jobs, tenancy
scripts/
├── pack.ts                              # pack-twice helper, refactored out of ds-release.ts
├── ds-release.ts                        # uses pack.ts (behaviour unchanged)
└── primitives-release.ts                # [Q2] packs into templates/web-business/vendor/codebase/
templates/web-business/                  # template version 2 (Phase 9)
├── vendor/codebase/codebase-primitives-<v>.tgz
├── apps/api/src/{app.ts, main.ts, system/…, generated/schema.ts}
├── apps/api/drizzle/                    # + the runtime tables' migration
└── apps/web/src/{generated/openapi.json, generated/api.ts, start-page.tsx}
```

**Structure Decision**: one new workspace package next to the design-system packages, in the same
root workspace (003 research R7). The generator lives in the package so that apps run it without
the toolkit. The fixture app is under the package's tests, never in the template.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Specified and planned while its dependency 003 is not Done (roadmap FR-007), and Phase 1 still under 003's G0 exception (constitution VIII) | Owner request on 2026-12-08: prepare 004 while 003's owner tasks are open | Waiting would idle the planning. The owner then recorded an exception to FR-007 (roadmap Revision Log, 2026-12-08), so implementation proceeds while 003's owner tasks stay open. |
| Testcontainers brought forward from 006 | Transactions, audit and job atomicity can only be proven on a real database (SC-003) | Mocks cannot show rollback behaviour. |
| Two runtime tables owned by the primitives, not a module | Audit and jobs are needed before modules exist (008–010) | A module-owned table needs the module contract (008). The audit table moves to the `audit-log` module in 009 (follow-up). |

## Blockers and Risks

1. **003 not Done (FR-007).** Owner tasks T041, T055 and T056 are open. The owner recorded an
   exception on 2026-12-08, so 004 is built now. After Phase 9, T041 and T055 run against template
   version 2.
2. **Four 003 decisions open.** The owner confirmed 004 proceeds on 003's current state (TS 6.0.3,
   default release age, repository-wide `.gitignore`). If they change later, the table above says
   which parts move.
3. **Size.** 9.5 of 10 days with cuts C1–C3. The next cut is ready: `defineJob` moves out if
   Phase 2 runs over 4 days (research R1).
4. **Open checks at implementation.** R4a: Zod schema derivation for Drizzle 0.45.4 with Zod
   4.6.5. R4b: drizzle-kit reading the generated table barrel. Each has a fallback in research.
5. **003 contract change.** Version 2 changes 003's health 503 body and the start page's data call
   (spec FR-015). 003's end-to-end tests do not assert the body, but 003's unit test does, and
   moves with it.
6. **`.specify/feature.json` points at 004.** Commands for 002 or 003 need it set back.
