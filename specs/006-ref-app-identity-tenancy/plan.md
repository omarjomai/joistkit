# Implementation Plan: Reference App #1, Identity and Tenancy

**Branch**: `006-ref-app-identity-tenancy` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-ref-app-identity-tenancy/spec.md`

**Status**: Planned and being implemented. The owner answered every question on 2026-12-10 (two
rounds, all a; research section 4), and the fixes of both analyses are applied. Implementation
started before 004b is Done, by owner exception (task T001).

**Markers**: **[R n]** refers to a plan decision in [research.md](research.md), section 3.
**[UNPROBED]** marks a point no one has run; a task proves it first. The reference is constitution
v1.3.1.

## Summary

006 builds the identity and tenancy half of reference app #1, the team task manager, by hand with
the primitives:
- **Accounts and sessions** in the app's own database (D3 a, Q2 a): sign-up, sign-in, sign-out, a
  session cookie, scrypt password hashes, a throttle on failed sign-ins that survives the failed
  call and cannot be raced, and the real actor resolver, inside the `members-roles` module [R1–R4].
- **Organizations, owner and member roles**, the member list and member page, role changes and
  removal, with "an organization always has an owner" kept by the operations and by the database
  [R6, R7].
- **Email invitations**: invite, resend, list, view, revoke, preview and accept, with secrets created
  at send time and stored only as hashes, a 7-day expiry, and idempotent acceptance; email through a
  job and SMTP, caught locally by Mailpit [R8, R11].
- **The isolation test suite** that proves "a member of B cannot read or write A's data" on every
  endpoint, and fails when an endpoint has no case; reused by 007 and spec 009; it becomes rule 4's
  isolation check in the check list [R9].
- **Pages** in Arabic and English with their states, refusal and value texts, a sign-in guard and a
  small header [R10].

To do that, spec 004's and 004b's packages and the design-system patterns gain ten small general
features the owner approved [R5]. The app lives in `reference/team-tasks/` [R12].

## Technical Context

**Language/Version**: TypeScript 6.0.3, `strict: true`; Node 24 (the toolkit's pin).

**Primary Dependencies** (exact pins at the proving tasks):
- **Reused**: the template's stack (`@codebase/primitives` on NestJS and Express, Drizzle ORM 0.45.4
  and drizzle-kit 0.31.11, Zod, React and Vite, TanStack Query, the design-system packages,
  `openapi-fetch`), Vitest, Testcontainers (12.2.2, the toolkit's pin; new in the app), Playwright.
- **New in the app**: Nodemailer (10.x) [UNPROBED version]; the Mailpit image in the app's compose
  files [UNPROBED tag].
- **No new dependency** for accounts and sessions: `node:crypto` (scrypt, random bytes, SHA-256).
- **Changed packages**: `@codebase/primitives` 0.2.0 → 0.3.0; `@codebase/web-primitives` 0.1.0 →
  0.2.0; `@codebase/ds-patterns` gains the password control [R5]; a template release vendors them.

**Storage**: PostgreSQL 17 (the app's database): six new tables and two hand-written migrations with
constraint triggers and a CHECK [data-model.md]; 004's audit and job tables.

**Testing**: package unit tests and Testcontainers tests for R5; module tests on Testcontainers
PostgreSQL (`*.db.test.ts`, in each module's `tests/` folder and, for the cross-module suites, in
`apps/api/test/`), run by their own Vitest configuration and check entry; Playwright end-to-end for
flows 1–3 in both languages, with Mailpit; page-state tests (004b's way).

**Target Platform**: Linux container (the template's image); development on Windows and WSL as in
003–005.

**Project Type**: a web app (the reference app) plus changes to three toolkit packages and the
template.

**Performance Goals**: sign-up and sign-in in a scripted end-to-end run within 2 minutes and 30
seconds (SC-005); invitation email in the catcher within 30 seconds (SC-004); a password hash 50 to
400 ms [R2].

**Constraints**: no hand-written route (rule 5); every operation has a policy; every state change
audited; no password, session token or invitation secret in any response body, log, job payload or
audit row (the invitation secret does travel in URLs, a recorded limit [R8]); no network or key in
CI; the app never imports toolkit source.

**Scale/Scope**: 18 operations after the size cuts (5 `auth`, 1 `organizations`, 5 `members-roles`, 6 `invitations`,
1 `system`), 1 job, 4 events, 6 tables, 2 custom migrations, 10 pages plus a header, 3 permission
names.

## Constitution Check

*GATE: must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies how | Status |
| --- | --- | --- |
| I. Executable Rules | Isolation, the permission matrix, the audit rule, the resolver and the two invariants become failing tests; the suite fails when an endpoint has no case [R9]. | Pass |
| II. Compose Modules | App code uses the 12 primitives only, in their homes; every page is a 004b page primitive; business rules in operations; no hand-written controllers or fetch calls (the session cookie is set by the router, R5). The header is the app's web wiring (a web module cannot fetch); the two custom migrations are SQL. See Complexity Tracking. | Pass |
| III. Module Contracts | The five future modules are separate folders with `server/`, `web/` and `tests/`, write only their own tables, import each other through `public.ts` (functions listed in R6) and form no cycle [R6]. Manifests come in 008/009 (out of scope). | Pass |
| IV. Secure and Tenant-Isolated | Every operation has a policy; tenant tables scoped; tenant-table access outside `ctx.tenant` is listed and tested [R7]; the actor resolver is module code with HTTP tests [R3]; every command of the four modules is audited and an audit test proves it; invariants are database constraints: unique, foreign keys to users, constraint triggers for "always an owner" and "a tenant row's organization exists", a CHECK on the invitation state [R7]; passwords scrypt with a per-email throttle lock, secrets hashed and created at send time, cookies HttpOnly/SameSite with an Origin check on every method but GET [R1, R2, R8]; inputs validated with Zod. | Pass |
| V. Verified Before Done | Module tests, end-to-end and page-state tests in both languages, with Arabic refusal and value texts [R5 item 9]; bootstrap evidence plus `codebase verify` on the app (FR-023); rule 4's isolation part becomes a check [R9]. | Pass |
| VI. Toolkit, Not Runtime | The app builds and runs without the toolkit; packages are vendored [R12]. | Pass |
| VII. Measured | Not affected. | Pass |
| VIII. Prove Reuse First | No speculative feature: password reset, email verification and multi-factor are out of scope. Configuration only where a second user exists: the role map (007, app #2), SMTP and URL settings (deployments). Package changes are the ten approved, each with a consumer here and in 009 [R5]. | Pass |
| Stack table | Backend, data access, validation, API, web, tests as listed. Mailpit is a development and CI mail catcher in the compose files, not part of the app's image. | Pass |
| Rules table, rule 4 | Rule 4's enforcer is "per-module integration test template": this spec builds it [R9] and wires it as rule 4's isolation check (Rule 4 handover, below). | Pass |

**Post-design re-check**: pass. No amendment is needed. If the custom migrations cannot be proved
[R7], keeping only application checks would deviate from Principle IV; that deviation is the owner's
to decide (task T030), not taken here.

## Project Structure

### Documentation (this feature)

```text
specs/006-ref-app-identity-tenancy/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md  tasks.md  work-log.md
├── contracts/ (operations.md, package-changes.md, isolation-suite.md, screens.md, email.md)
├── evidence.md                       # created during implementation
└── checklists/requirements.md
```

### Source code (repository root)

```text
packages/primitives/                     # 0.2.0 → 0.3.0 [R5 items 1–5, 10]
├── src/operation.ts  app.ts  executor.ts  router.ts  server.ts  actor.ts  errors.ts  gen/openapi.ts  index.ts
├── src/entity.ts                        # unique: [[...]]
├── src/testing/ (isolation.ts, matrix.ts, index.ts)      # @codebase/primitives/testing
└── tests/unit/  tests/db/
packages/web-primitives/                 # 0.1.0 → 0.2.0 [R5 items 6–9]
├── src/runtime.tsx  states.ts  list-page.tsx  detail-page.tsx  form-page.tsx
└── tests/unit/
packages/design-system/patterns/         # password control [R5 item 7]
templates/web-business/                  # template release vendoring them (next version number);
├── codebase.checks.json                 # rule 4 handover: entry `isolation`
├── vitest.db.config.ts                  # module tests on Testcontainers (app root)
└── apps/api/test/isolation.db.test.ts   # starter isolation test (system.health exempt)
reference/team-tasks/                    # NEW: reference app #1 [R12]
├── apps/api/src/
│   ├── app.ts  main.ts  config.ts  roles.ts   # modules, role map, APP_URL/SMTP, Referrer-Policy
│   ├── auth/ (server/…, server/public.ts, tests/*.db.test.ts)
│   ├── organizations/ (server/…, tests/)
│   ├── members-roles/ (server/actor.ts = the resolver, server/…, tests/)
│   ├── invitations/ (server/…, server/jobs/send.ts, tests/)
│   ├── notifications-email/ (server/send-email.ts, server/templates/, tests/)
│   └── system/                          # from the template
├── apps/api/drizzle/                    # generated migrations + the two custom migrations
├── apps/api/test/ (isolation, permissions, audit, actor).db.test.ts
├── vitest.db.config.ts                  # app root, next to vitest.config.ts
├── apps/web/src/ (header.tsx, pages.ts, <module>/web/pages/*.tsx, <module>/web/public.ts, i18n texts)
├── e2e/ (flows.spec.ts)                 # Playwright, Mailpit API
├── compose.yaml  compose.dev.yaml       # + mailpit service
└── codebase.checks.json  README.md      # + entries `module-tests` and `isolation` (rule 4)
```

**Structure decision**: one new folder for the app; three package releases and a template release.
No new toolkit package.

## Rule 4 handover (with spec 005b)

005b splits rule 4 into a static guard (005b's `arch/tenant-access`) and the isolation test (owner
answer 9a on 005b; 005b research E16). Either spec may land first; 005b waits for 005 Done, so 006
is expected first. The rule, written the same in both specs:
- **006 always builds and wires its part.** It adds a check entry `isolation` that names rule 4 to
  the template (the next template version, with a starter test) and to app #1, in task T047.
- **The part not built yet stays listed** with its spec, the way rule 3's graph half is: if 005b has
  not landed, the list's `notBuilt` entry `{ "rule": "4", "spec": "005b" }` becomes `{ "rule": "4",
  "part": "static guard", "spec": "005b" }` and `ruleInfo.4` is `{ "part": "isolation test" }`; if
  005b has landed, 006 removes its `{ "rule": "4", "part": "isolation test", "spec": "006" }` entry
  and `ruleInfo.4.part`, so one rule 4 row covers both parts, also in the toolkit's list (the
  package's isolation-suite test, tagged `[rule 4]`).
- **The spec that lands second merges**: it removes the last `notBuilt` part of rule 4 and
  `ruleInfo.4.part`, and edits 005's `contracts/check-list.md` and `contracts/evidence-report.md` in
  place to match, as 005b does. Template version numbers: each takes the next number when it lands.

## Size

| Work package | Days |
| --- | --- |
| Package changes (session with the null token, cookie, Origin check; 401 and the tests it changes; composite unique; redaction; audit organization) | 1.15 |
| Isolation suite and permission matrix helper | 0.6 |
| Web primitives 0.2.0 and the password control | 0.8 |
| Package, design-system and template release | 0.35 |
| Rule 4 handover (template and app check entry) | 0.3 |
| App #1 folder, module-test configuration, compose with Mailpit, CI | 0.5 |
| `auth` | 1.25 |
| `organizations` and `members-roles`, with the resolver and the trigger migration | 1.35 |
| `invitations`, with the send job and its migration | 1.1 |
| `notifications-email` | 0.35 |
| Pages and header in both languages | 1.7 |
| Isolation cases, invitation tests, permission matrix, audit test | 0.95 |
| End-to-end flows 1–3 | 0.6 |
| Evidence, verify, review fixes | 0.6 |
| **Total** | **11.6** |

Range 9.95 to 14.25: **over M (10)**. A size checkpoint task (T041) sits after the invitation
stories; the two cuts in research R13 bring it to about 11.05, and each needs the owner's decision
and a spec edit at the checkpoint. The owner chose one spec (answer N3 a); the overrun is logged
against SC-008. All figures are estimates.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| Changing spec 004's and 004b's packages and the design-system patterns from 006 | Sign-in is the first consumer of sessions, signed-out pages, composite keys, audit redaction and organization, password fields, actions that lead elsewhere and page texts in both languages [R5]. | App-level code would need a hand-written route (rule 5), a token in browser storage, pages outside the primitives, and copies of the redaction and isolation suite in every app. |
| Two hand-written SQL migrations with deferred constraint triggers and a CHECK | "An organization always has an owner", "a tenant row's organization exists" and "pending matches the state" must be database constraints (Principle IV), and the primitives cannot declare a trigger, a CHECK or a foreign key from the text `organization_id` [R7]. | Application checks alone break Principle IV; a primitive for triggers or a uuid `organization_id` with a reference would be another package change and would change 004's tenant column for every app. |
| The header and guard as the app's web wiring (`apps/web/src/header.tsx`) | They must fetch (`members-roles.mine`, the switch), which the template's rule 6 forbids in a web module; 004b left layout chrome out of scope. The security decision stays on the server (the 401). Its pure helpers are module code [R10]. | A header primitive would be a new page primitive (a 13th) for one consumer. |
| A mail catcher container in the app's compose files and CI | Invitation emails must be proven end to end without leaving the machine (FR-022). | A fake transport in tests would not prove SMTP delivery; a real provider needs keys. |
| Tenant-table access outside `ctx.tenant(...)` (resolver, `mine`, preview, accept, the membership handlers, the last-owner lock) | The person is not yet acting in the organization, or the access needs a row lock that `ctx.tenant` lacks [R7]. Each filters by the user, the secret, the event's organization or the caller's organization and is tested. | A primitive "act as organization X" or a lock option would widen the tenant API for every app. |
| A failed sign-in commits (a failure row and an audit entry) and answers 401 | A throw rolls back the failure row, so the throttle would never trigger [R2]. | A refused-but-committed outcome in the executor would be a further package feature. |
| The invitation secret in URLs (the link path and the preview request) | 004b's detail page takes its record id from its path and loads by GET [R8]. | A detail page that loads by POST would be a further package feature. Recorded with its mitigations. |

## Blockers and Risks

1. **004b not Done (FR-007)**: lifted by owner exception (T001).
2. **Template version numbers with 005b.** Each spec's template release takes the next number when
   it lands; the rule 4 handover above says who merges what.
3. **Cross-spec notes** (005b's documents carry the matching lines): its rule 4 guard will flag the
   tenant-table access of [R7] until their `arch.exception(...)` entries exist (T055); its rule 11
   reader reads [R5] item 3 (whoever lands second); its toolkit verify ignores `reference/` (whoever
   lands second, T021).
4. **[UNPROBED] points**, each with a proving task first: keeping the session token out of the
   OpenAPI output [R5]; scrypt timing [R2]; the custom migrations on PGlite, `postgres:17`,
   drizzle-kit's journal and 005b's drift check [R7]; isolation snapshot speed [R9]; Nodemailer and
   Mailpit pins [R11].
5. **Security review.** Accounts and sessions are security code written in this spec. Mitigation:
   standard algorithms, a small surface, tests for every rule of FR-002 to FR-006, Semgrep, and the
   independent review task reads this code first.
6. **Size**: over M; checkpoint, cuts, the overrun logged (answer N3 a).

## Owner answers

All a, 2026-12-10 (research section 4): D3, Q2–Q6, FR-003 (7a), the first-analysis fixes (8a); then
P1 (password control), P2 (`then` on detail actions), N1 (audit organization), N2 (page texts), N3
(one spec, cuts at the checkpoint); the exception to FR-007.
