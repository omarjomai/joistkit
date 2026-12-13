# Work log: 004 Composition Primitives

## Resume note

- **State (2026-12-08)**: Implementation done: 61 of 62 tasks. Open: OWNER task T062 (log hours,
  compare with size M). Final checks: 223 toolkit unit tests (Windows and Linux) including the
  12-case misuse catalog and a declarations check; 51 end-to-end tests in WSL (003's suite on
  template version 2, the shell "add a feature" path, 20 real-database tests); Semgrep 0 high;
  jscpd 0 hand-written clones; identical shells on Windows and WSL. Evidence rows 1–42.
- **003's recorded evidence is superseded for the current tree** (its 117 unit, 26 end-to-end and
  48 hash-line counts describe template version 1); its owner tasks T041 and T055 now run against
  template version 2.
- **How to resume**: run `/speckit-implement` for 004 (`.specify/feature.json` must point at
  `specs/004-composition-primitives`) and continue at the first unticked task in `tasks.md`. A task
  is ticked only after its check passed. Evidence rows are in `evidence.md`.
- **Environments**: as in 003. Unit tests and the misuse harness run on Windows (Node 24, pnpm from
  `packageManager`). Database tests (Testcontainers) and shell end-to-end tests run in WSL in the
  synced copy `~/codebase-kit` (`bash scripts/sync-wsl.sh`), with nvm Node 24 and Docker.
- **Leave alone**: the owner's other local containers, spec 002 files, spec 003 files (except as the
  owner approves), `~/t031`, `~/bench-kit*`.

## Decisions

| Date | Decision | By |
| --- | --- | --- |
| 2026-12-08 | Exception to roadmap FR-007: 004 implementation may start before 003 is Done; 003's owner tasks T041, T055, T056 stay open (T001) | Owner |
| 2026-12-08 | Q1 = A (split web primitives into 004b; cuts C1 schedules, C2 nested calls, C3 back-off), Q2 = A (vendored package), Q3 = A (handlers inside the transaction) (T002) | Owner |
| 2026-12-08 | Proposals P1 and P2 applied to the roadmap (Revision Log row, 004b entry, dependency map, traceability, Phase 1 estimate); P3 stays with 004b (T003) | Owner |
| 2026-12-08 | The four open 003 decisions stay open; 004 builds on 003's current state: TypeScript 6.0.3, pnpm's default release age, repository-wide `.gitignore` (T004) | Owner |
| 2026-12-08 | T044 size checkpoint: continue with no cut; the owner logs hours later (T062) | Owner |
| 2026-12-08 | T053: the agent may edit 003's `contracts/shell-layout.md` health row for template version 2 | Owner |
| 2026-12-08 | Template version 2's `db.ts` listens for pg pool errors, so a dropped database connection no longer exits the app (found by the new 503 end-to-end check) | Agent |
| 2026-12-08 | Analysis findings: G1 (paging on `list-notes`, max 100), G2 (unique violation tested), C1 (`auditCommands`), U2 (baseline hashes) done; C2 recorded as a 005 follow-up; G3 (events emitted outside an operation) is structural: `emit` exists only on a handler's context, so there is nothing to misuse, and no catalog case was added | Agent |
| 2026-12-08 | Jobs store the enqueuing actor (`codebase_jobs.actor`); `createServer` takes the app's `db` (not a URL) and a worker option with a poll interval and a stop path | Agent |
| 2026-12-08 | Analysis findings I1 (cuts reflected in the spec), U1 (FR-005 scoped to `ctx.tenant`), I2 (US1 test on the fixture app) and I3 (estimate) applied with the T002 answers | Agent |

## Timeline

| Date | Event |
| --- | --- |
| 2026-12-08 | Spec, plan, tasks and analysis written; owner answered the gates; implementation started |
| 2026-12-08 | Phases 1–7 done by the agent in one session (about 1.5 hours of agent time; owner hours not yet logged) |
| 2026-12-08 | Phases 8–10 done; template version 2 released; 61 of 62 tasks, T062 (owner hours) open |
| 2026-12-09 | Spec 004b (under its own FR-007 exception) changed 004's package and tests: `codebase-gen` now appends a `Register` augmentation for `@codebase/web-primitives` to `api.ts`, so `@codebase/primitives` is 0.2.0 and the fixture client was regenerated; the misuse catalog's suites moved to `tests/misuse/suites.ts` (shared with 004b's page catalog); the declarations check moved to `tests/declarations-helper.ts`; the misuse tsconfig maps the web and design-system packages; `vendor-tamper` now checks every vendored package. New apps now get template version 3 (004b evidence) |

## Effort log (OWNER, T062)

| Date | Hours | What |
| --- | --- | --- |

## Open checks

| Check | Outcome |
| --- | --- |
| R4a: Zod schema derivation for Drizzle 0.45.4 and Zod 4.6.5 | Settled 2026-12-08: drizzle-orm 0.45.4 exports no Zod helpers; `drizzle-zod` 0.8.3 (imports `zod/v4`, peer `^3.25 \|\| ^4`) derives insert, update and select schemas that work with Zod 4.6.5 (entity.test.ts) |
| R4b: drizzle-kit reads the generated table barrel | Settled 2026-12-08: `drizzle-kit generate --dialect postgresql --schema packages/primitives/tests/fixture/generated/schema.ts` (0.31.11) read both fixture tables through the barrel (which imports the app root and calls `entityTables`) and wrote the expected CREATE TABLE and index statements. No fallback needed |

## Follow-ups for later specs (T059)

| Spec | Follow-up |
| --- | --- |
| 004b | Web primitives `slot`, `defineListPage`, `defineFormPage`, `defineDetailPage`, and the list, form and detail page patterns (roadmap entry added on 2026-12-08); proposal P3 (constitution wording for the larger starter set) is decided there. |
| 005 | Location checks for the primitives' home locations (finding C2; constitution II), the rule 5 ESLint ban on direct request calls in web code (today a toolkit test, `web-client-only.test.ts`), and `codebase-gen --check` inside `codebase verify` (today inside the shell's `pnpm typecheck`). |
| 006 | The real `ActorResolver` (decision D3; apps use `anonymousActor` until then), the tenant isolation test template (rule 4; unscoped `ctx.db` access to tenant tables is possible in 004, FR-005), and job schedules (cut C1) if invitation expiry needs them. |
| 006 or 007 | Nested operation calls (cut C2, FR-012) if a feature needs them. |
| 009 | `codebase_audit_entries` moves to the `audit-log` module. |
| First consumer | Retry back-off (cut C3); today a fixed delay. |
| 003 | Template version 2 changes what 003's owner tasks T041 (hosted CI run) and T055 (timed setup) run against: the new shell now includes the primitives, the generated client and one migration. Both still apply as written. |
| Toolkit | `openapi-typescript` 7.13.0 declares a `typescript ^5` peer; it works with TypeScript 6.0.3, and pnpm reports the unmet peer as a warning (`pnpm peers check`). Revisit when 003's TypeScript decision is made. |
