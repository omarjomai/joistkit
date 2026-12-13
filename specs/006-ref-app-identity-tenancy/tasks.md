---

description: "Task list for 006 Reference App #1, Identity and Tenancy"
---

# Tasks: Reference App #1, Identity and Tenancy

**Input**: the design documents in `specs/006-ref-app-identity-tenancy/`.

**Prerequisites**: `plan.md`, `spec.md`, `research.md` (D3 and R1–R13, owner answers in section 4),
`data-model.md`, `contracts/` (operations, package-changes, isolation-suite, screens, email),
`quickstart.md`, constitution v1.3.1.

**Written on the owner's answers** (two rounds, all a, 2026-12-10; research section 4).

**Tests**: included; the spec requires them (FR-014 to FR-017, FR-019, FR-022) and so does
constitution Principle V. Within a phase, a test task comes before the code it covers and must fail
first; it names the task that turns it green.

**Paths**: toolkit paths from the repository root; app paths from `reference/team-tasks/`
(written `app:`). Testcontainers, compose and end-to-end tests run in WSL (Docker), as in 003–005.
Module tests on a database are named `*.db.test.ts` and run through `app:vitest.db.config.ts` (at the
app root, next to the app's `vitest.config.ts`, which runs every unit project from there).

## Markers

- **OWNER**: only the project owner does this task; an agent must not do or simulate it.
- **Gate**: every task from T004 on waits for T001.
- **[UNPROBED]**: no one has run this yet. The task proves it and records the result in
  `evidence.md` before other work builds on it; if it fails, stop and report with the fallback that
  `research.md` names.

## Standing rules

- **A task is ticked only after its own check passed** (the tests, typecheck, lint or end-to-end run
  it names), with the command and result in `evidence.md`.
- **Release before app work**: after a change to `packages/primitives`, `packages/web-primitives` or
  the design-system packages, release them (`template.json` names the new versions, then `pnpm
  ds:release`, `pnpm primitives:release`, `pnpm template:lock`), re-vendor into the app
  (`app:vendor/`) and relock the app, before the app's tests. Read the lockfile diff; a new
  release-age exclusion is stopped and reported.
- **Every new operation gets its isolation case and its permission-matrix row in the same change**
  (from US4 on, the suite fails otherwise); the audit test finds new commands by itself.
- **Secrets**: no password, session token or invitation secret in a response body, a log line, a job
  payload, an audit row or a committed file; test values are generated per test.
- **Errors**: apps throw only `NotFound`, `Conflict` and `Unavailable`; codes are written `not_found`,
  `unauthenticated` and so on, as the primitives send them.
- **No weakening**: no test or check is weakened or skipped to pass. Changing an existing 403
  expectation to 401 for a signed-out caller follows the approved package change (T008).
- **Containers**: Docker only in WSL, only this spec's own compose projects and Testcontainers, on
  their own ports; every run removes its containers and volumes; other containers are left alone.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [X] T001 OWNER: lift the FR-007 block: 004b is Done in `specs/001-v1-roadmap/spec.md`, or the owner records an exception in the roadmap's Revision Log and in the Decisions table of `specs/006-ref-app-identity-tenancy/work-log.md`. Nothing from T004 on starts before this. **Started by owner exception (2026-12-10)**: 004b's only open item is its owner hours task; recorded in `work-log.md` (Decisions).
- [X] T002 OWNER: answer D3 and Q2–Q6, the FR-003 question and the first-analysis fixes (all a, 2026-12-10); recorded in `specs/006-ref-app-identity-tenancy/work-log.md`, `spec.md` (Clarifications), `research.md` section 4, and D3 in the roadmap's Decision Register.
- [X] T003 OWNER: answer the second round (P1, P2, N1, N2, N3; all a, 2026-12-10); recorded in `work-log.md`, `spec.md` (Clarifications) and `research.md` section 4.
- [X] T004 Create `specs/006-ref-app-identity-tenancy/evidence.md` with the evidence table (command, exit status, date) and record the baseline: toolkit `pnpm typecheck` and `pnpm test` on Windows; typecheck, unit and end-to-end suites in WSL.

---

## Phase 2: Foundational (package changes, release, the app folder)

- [X] T005 Add a regression test in `packages/primitives/tests/unit/events-nested.test.ts` that an event emitted by an event handler runs its own handlers in the same transaction, and that an error thrown by a handler rolls back the whole operation with that error as its outcome (research section 1, read from `executor.ts`).
- [X] T006 [P] Write failing tests in `packages/primitives/tests/unit/session.test.ts` (`contracts/package-changes.md` items 1, 1b, 1c): a `'start'` command with a token sets cookie `session` with HttpOnly, SameSite=Lax, Path=/, Max-Age 400 days, and `Secure` only for an https `publicUrl`; the body and the generated OpenAPI have no `sessionToken`; a null token answers 401 `unauthenticated` with no cookie and the handler's writes committed (fake store); a `'start'` operation without `sessionToken` in its output, a `session` query and a command declared with GET fail assembly; `createServer` refuses to start with a `session` operation and no `publicUrl`; `'end'` clears the cookie; a POST, PUT, PATCH and DELETE with the cookie and a missing or foreign `Origin` are `forbidden`, a GET is not checked; `readSessionToken` reads the cookie; `Actor.sessionId` reaches the handler. Turned green by T007.
- [X] T007 [UNPROBED] Implement items 1, 1b, 1c in `packages/primitives/src/operation.ts`, `app.ts` (assembly checks), `router.ts`, `server.ts`, `actor.ts`, `src/gen/openapi.ts` and `index.ts` (exports). Keeping `sessionToken` out of the API description is the unprobed part (fallback in research R5 item 1); record how in `evidence.md`.
- [X] T008 [P] Write failing tests in `packages/primitives/tests/unit/unauthenticated.test.ts`: a signed-out actor on a `signedIn` or `can(...)` operation gets 401 `unauthenticated`; a signed-in actor without the permission still gets 403; public operations unchanged. Change the expectations the approved change alters: the GET with a null actor in `packages/primitives/tests/db/operations.e2e.test.ts` (403 → 401) and the status table in `packages/primitives/tests/unit/errors.test.ts` (adds `unauthenticated: 401`); `packages/primitives/tests/unit/router.test.ts` keeps 403 (its default caller is signed in), as does every signed-in-without-permission test. Turned green by T009.
- [X] T009 Implement the `unauthenticated` outcome in `packages/primitives/src/executor.ts`, `src/errors.ts` (code, status, the class the executor raises) and the error code list of `src/gen/openapi.ts`; regenerate the fixture `packages/primitives/tests/fixture/web/generated/`. Spec 004's documents are not edited; record the outcome in the package README.
- [X] T010 [P] Write failing tests: `packages/primitives/tests/unit/entity-unique.test.ts` (`unique: [['a','b']]` yields a constraint named `<table>_a_b_unique` in the migration drizzle-kit generates; an unknown column name throws at definition) and `packages/primitives/tests/db/entity-unique.e2e.test.ts` (Testcontainers: a duplicate pair is a `conflict`). Turned green by T011.
- [X] T011 Implement the `unique` option in `packages/primitives/src/entity.ts`. If 005b's rule 11 check exists (`packages/checks/lib/constraints/declared.mjs`), make its declared reader read the option, with a case in `packages/checks/tests/constraints.test.ts`; otherwise record the cross-spec note in `work-log.md` (005b's reader then reads it).
- [X] T012 [P] Write failing tests in `packages/primitives/tests/unit/redact.test.ts` (fake store): an operation with `redact: ['password']` stores `"[redacted]"` in its audit entry; an operation with `redact: ['id']` whose output has no `id` records a null `subject_id`, never the redacted value; an operation with `auditOrganization: (o) => o.organizationId` records that organization instead of the caller's; a scan of every audit row the test app writes finds no test password or secret. Turned green by T013.
- [X] T013 Implement `redact` and `auditOrganization` in `packages/primitives/src/operation.ts`, `app.ts` and the audit writer in `src/executor.ts`.
- [X] T014 [P] Write failing tests in `packages/primitives/tests/db/testing-isolation.e2e.test.ts` (Testcontainers) on a toy app with one tenant entity and three operations (one leaking on purpose): the suite catches the leak, fails on a missing case and on a case for an unknown operation, lists exemptions; `permissionMatrix` catches a wrong policy, a missing row, and a signed-out call that is not `unauthenticated` (`contracts/isolation-suite.md`). Turned green by T015.
- [X] T015 [UNPROBED] Implement `packages/primitives/src/testing/` (`isolation.ts`, `matrix.ts`, `index.ts`) and the `./testing` export in `packages/primitives/package.json`; record the suite's run time on the toy app (research R9).
- [X] T016 [P] Write failing tests in `packages/web-primitives/tests/unit/unauthenticated.test.tsx` and `tests/unit/action-then.test.tsx`: a 401 on a list or detail page's load and on a detail page's action calls `onUnauthenticated(path)` and renders nothing; a 401 on a form page's submit shows its text at form level and does not call it; without the prop a 401 shows the error state; 403 stays no-permission; a detail action with `then` goes to the returned path after success and does not reload; without `then` it reloads as before. Turned green by T017.
- [X] T017 Implement items 6 and 8 in `packages/web-primitives/src/runtime.tsx`, `states.ts`, `list-page.tsx`, `detail-page.tsx` and `form-page.tsx`.
- [X] T018 [P] Write failing tests: `packages/design-system/patterns/tests/form-page.test.tsx` (a `password` field renders `type="password"` with `autocomplete` current or new password) and `packages/web-primitives/tests/unit/page-texts.test.tsx` (a form page's `refusals.conflict` and `refusals.unauthenticated` replace the server's message, in Arabic and English; a detail action's `refusals` likewise; list columns' and detail fields' `values` show the text for a known value and the raw value otherwise; a form page's `password` control clears after submit). Turned green by T019.
- [X] T019 Implement items 7 and 9: the `password` control in `packages/design-system/patterns/src/form-page.tsx` and in `packages/web-primitives/src/form-page.tsx` (field spec type), `refusals` and `values` in `form-page.tsx`, `detail-page.tsx` and `list-page.tsx`; type tests for the new options in `packages/web-primitives/tests/unit/page-options-types.test.ts` (004b's `tests/misuse/` holds exactly its catalog a–j).
- [X] T020 Release: `@codebase/primitives` 0.3.0, `@codebase/web-primitives` 0.2.0 and the design-system patterns (`package.json` versions; `template.json` names them with the next template version number; `pnpm ds:release`; `pnpm primitives:release`; the template's regenerated `apps/web/src/generated/` for the error code list; `pnpm template:lock`; the pins in `packages/cli/tests/template-versions.test.ts`); run the toolkit's whole end-to-end suite in WSL and record it.
- [X] T021 Create reference app #1 (research R12, answer Q3 a): from `reference/`, `node ../packages/cli/src/main.ts new team-tasks --profile web-business`; add `README.md` (what the app is, how to run it); add `testcontainers` and `@testcontainers/postgresql` (12.2.2, the toolkit's pins) to `app:apps/api/package.json`, `app:vitest.db.config.ts` (`**/*.db.test.ts`, one file at a time), exclude `*.db.test.ts` from the unit run, and a check entry `module-tests` (tool: docker) in `app:codebase.checks.json`; add `reference/**` to the toolkit's lint, duplication and security ignore lists if 005b's toolkit files exist, else record the cross-spec note in `work-log.md`; check that `bash scripts/sync-wsl.sh` copies the folder and that the app's own CI passes unchanged in WSL.
- [X] T022 [UNPROBED] Email plumbing: add Nodemailer (pin the current 10.x after reading its release notes) to `app:apps/api/package.json`; add a `mailpit` service (pinned tag) to `app:compose.yaml` and `app:compose.dev.yaml` (the CI compose project uses `compose.yaml`; neither is the production image), on ports of its own; add `SMTP_URL`, `MAIL_FROM`, `APP_URL` to `app:apps/api/src/config.ts` (refuse to start without `SMTP_URL` or `APP_URL`). In WSL, send one message through Mailpit and read it through its HTTP API. Record the pins.

**Checkpoint**: the packages are released, the app exists and passes its CI, email reaches Mailpit.

---

## Phase 3: User Story 1 - Sign up and create an organization (P1)

**Goal**: sign up with an organization, sign out, sign in; sessions, throttle, the real actor, the
owner invariant in the database.

**Independent test**: sign up, land on the start page as owner, sign out, sign in again.

- [X] T023 [P] [US1] Write failing tests in `app:apps/api/src/auth/tests/auth.db.test.ts` (Testcontainers): sign-up creates user, organization and owner membership in one transaction, and its audit entry records the new organization; a blank organization name creates the account only; email normalized and unique (race: two parallel sign-ups, one account); a taken email gives `conflict` "An account with this email already exists."; password 11 and 129 characters refused, 12 and 128 accepted; a wrong password and an unknown email both answer 401 with the same message and the same response shape, and both run exactly one password hash (FR-003, counted); each failed check leaves one `auth_failed_sign_in` row and one audit entry with `password` redacted; after 5 failures in 15 minutes the next attempt is refused without a password check and adds no row; 10 parallel wrong attempts for one email leave exactly the rows the throttle allows (the per-email lock); the cookie's Max-Age is 400 days; a session under 15 days from expiry gets its server expiry moved to 30 days, one past expiry is refused and deleted, one 400 days after sign-in is refused whatever its expiry; sign-out ends the session and clears the cookie. Turned green by T026–T029.
- [X] T024 [P] [US1] Write failing tests in `app:apps/api/test/actor.db.test.ts` (Testcontainers, the real server with cookies, research R3): a request with a valid cookie acts as the user in the session's organization with the role's permissions; renewal through a request; switching to an organization the person belongs to makes the next request act there; switching to one they do not belong to grants nothing (the next request acts in no organization, the one after falls back to their own; research R3); a removed member's next request in that organization acts in no organization (a tenant operation is 403), and the request after that falls back to another of their organizations; no cookie is signed out. Turned green by T028–T029.
- [X] T025 [US1] [UNPROBED] Measure the scrypt hash time (research R2) in WSL and in the app's container; if over 400 ms, set N to 2^16 and record it in `research.md` R2 and `evidence.md`.
- [X] T026 [US1] Module `auth` in `app:apps/api/src/auth/`: `server/schema.ts` (`auth_user`, `auth_session` with `actingOrganizationId`, `auth_failed_sign_in`; `data-model.md`), `server/password.ts` (scrypt, at most 4 at once), `server/session.ts`, `server/policies.ts`, `server/events.ts` (`auth.signed-up`), `server/operations/` (`sign-up.ts` with `session: 'start'`, `redact: ['password']` and `auditOrganization`; `sign-in.ts` with `session: 'start'`, `redact: ['password']` and the per-email lock; `sign-out.ts` with `session: 'end'`; `me.ts`; `switch-organization.ts`; `contracts/operations.md`), `server/module.ts` (`auditCommands: true`), `server/public.ts` (`users`, `findSession`, `setSessionOrganization`, `usersByIds`, `userIdByEmail`; research R6).
- [X] T027 [US1] Module `organizations` in `app:apps/api/src/organizations/`: `server/schema.ts`, `server/events.ts` (`organizations.created` and the handler of `auth.signed-up`; slug: lower case, Latin letters and digits joined by `-`, `org` when empty, `-` and 4 random characters when taken), `server/operations/get.ts`, `server/module.ts` (`auditCommands: true`), `server/public.ts` (`organizations`, `organizationsByIds`); a slug test in `app:apps/api/src/organizations/tests/slug.test.ts` (Arabic name, collision).
- [X] T028 [US1] Module `members-roles` (first part) in `app:apps/api/src/members-roles/`: `server/schema.ts` (membership with `unique: [['organizationId','userId']]`, `userId` references `auth`'s `users`), `server/policies.ts`, the handler of `organizations.created`, `server/operations/mine.ts`, `server/actor.ts` (`createActorResolver({ roles, db })`, research R3), `server/module.ts` (`auditCommands: true`), `server/public.ts` (`createActorResolver`, `membershipOf`, `membershipsOf`).
- [X] T029 [US1] App root: `app:apps/api/src/roles.ts` (the role map), `app.ts` (the modules), `main.ts` (`actorResolver: createActorResolver({ roles, db })`, `publicUrl` from `APP_URL`, `Referrer-Policy: same-origin` on the web app's pages and files); run `pnpm gen:api` and `pnpm --filter @app/api db:generate`; T023 and T024 pass.
- [X] T030 [US1] [UNPROBED] The `members-roles` custom migration (research R7, `data-model.md` "Constraint triggers"), after T029's generated migration: `pnpm --filter @app/api exec drizzle-kit generate --custom`, then the SQL for the three triggers in `app:apps/api/drizzle/`. Write `app:apps/api/src/members-roles/tests/invariants.db.test.ts` (direct SQL that bypasses the operations): demoting or deleting the last owner fails at commit; an organization inserted without an owner fails at commit; a membership of an unknown organization fails at commit; two concurrent transactions that each demote a different one of two owners: one commits, the other fails. Prove and record in `evidence.md`: the migrations apply on `postgres:17` and on PGlite (005b's `codebase-check constraints apps/api` when it exists, else a PGlite apply in a scratch script); a following `db:generate` writes nothing; 005b's drift check, when it exists, reports nothing for them. If any proof fails, stop: the fallback (application checks only) deviates from constitution IV and needs the owner's decision.
- [X] T031 [US1] Web: `app:apps/web/src/auth/web/pages/sign-up.tsx`, `sign-up-invited.tsx` and `sign-in.tsx` (form pages with the `password` control, `refusals` texts, `then` through `nextPath()`), `app:apps/web/src/auth/web/next-path.ts` and `web/public.ts`, `app:apps/web/src/organizations/web/pages/organization.tsx` (detail page `/organizations/:id`), `PagesProvider` `onUnauthenticated`, and the header `app:apps/web/src/header.tsx` (signed in: organization name, sign-out; signed out: language switch, sign-in and sign-up links keeping `next`; `/` redirect; the guard through `members-roles.mine`; the switch on opening an organization; `contracts/screens.md`), all texts in Arabic and English; replace the template's start page and its tests (`app:apps/web/src/start-page.tsx`, `app:apps/web/test/start-page.test.tsx`, `app:e2e/start-page.spec.ts`) with the header's and the pages'.
- [X] T032 [US1] Page-state tests for the three auth pages and the organization page in both languages in `app:apps/web/src/**/tests/`; unit tests that `nextPath()` refuses `//evil` and absolute URLs; header tests (the `/` redirect, signed-out links). Run the app's CI in WSL.

**Checkpoint**: flow 1 works by hand in both languages.

---

## Phase 4: User Story 2 - The owner invites people by email (P1)

**Goal**: invite, resend, list, view, revoke; one email per sending, secrets created at send time.

**Independent test**: invite an address, read the email in Mailpit, see it pending, revoke it.

- [X] T033 [P] [US2] Write failing tests in `app:apps/api/src/invitations/tests/invitations.db.test.ts` (first part): create saves a pending invitation with a null `token_hash` and enqueues one `invitations.send` job whose payload is only `{ invitationId }`; running the job stores a hash and sends one email whose link holds the matching secret, with the inviter's name and organization HTML-escaped; a resend sets `token_hash` to null in the same call (the old secret is refused at once), moves the expiry and enqueues the job again; the job on a revoked or accepted invitation sends nothing; a send that fails is retried, and after the last attempt the job is failed and the invitation still pending; revoke racing a resend leaves one consistent row (conditional updates); list (with `limit` and `offset`) shows pending and expired; get; revoke; a member gets 403 on create, list, get and revoke; inviting an existing member is `conflict` and leaves no row and no job; no job payload, audit row or log line holds a secret. Turned green by T034–T036.
- [X] T034 [US2] Module `notifications-email` in `app:apps/api/src/notifications-email/`: `server/send-email.ts` (`sendEmail`, SMTP via Nodemailer, HTML-escaped values), `server/templates/` (invitation, Arabic and English, text and HTML; `contracts/email.md`), `server/module.ts`, `server/public.ts`, `tests/send-email.test.ts`.
- [X] T035 [US2] Module `invitations` in `app:apps/api/src/invitations/`: `server/schema.ts` (`unique: [['organizationId','email','pending']]`, nullable sensitive `tokenHash`, references to `auth`'s `users`), `server/policies.ts` (`invitations.manage`), `server/events.ts` (`invitations.created`, `invitations.accepted`), `server/jobs/send.ts` (research R8), `server/operations/create.ts`, `list.ts`, `get.ts`, `revoke.ts` (conditional updates), `server/module.ts` (`auditCommands: true`), `server/public.ts`; the `invitations` custom migration (`drizzle-kit generate --custom`: the organization-exists trigger and the `pending`/`status` CHECK; cases in `app:apps/api/src/invitations/tests/invariants.db.test.ts`, proved as in T030); add the permission to the owner role in `roles.ts`.
- [X] T036 [US2] In `members-roles`, the handler of `invitations.created` that throws `Conflict` ("This person is already a member.", research R6); regenerate; T033 passes.
- [X] T037 [US2] Web: `app:apps/web/src/invitations/web/pages/list.tsx` (list page with role and status values, row → invitation, page action invite), `invitation.tsx` (detail page with revoke and send-again actions and their refusal texts) and `new.tsx` (form page), texts in both languages, page-state tests.

---

## Phase 5: User Story 3 - Accept an invitation (P1)

**Goal**: a new or existing person joins with the invited role; bad invitations are refused.

**Independent test**: accept as a new person; try an expired, a revoked and an accepted link.

- [X] T038 [P] [US3] Write failing tests in `app:apps/api/src/invitations/tests/accept.db.test.ts` (FR-016): preview of each state, with `signedInAsInvitee` true, false and null; preview of an unknown secret and of an invitation's id in place of its secret are `not_found`; accept creates the membership with the role; accepting twice returns the same result and one membership; expired (at and after the expiry time), revoked, and accepted-by-someone-else are `conflict` with their messages; a wrong email is `conflict` with its message; an existing member's accept keeps one membership; accept racing a revoke ends in exactly one of the two; the accept audit entry has `id` redacted, the invitation's id as its subject and the joined organization. Turned green by T039.
- [X] T039 [US3] `app:apps/api/src/invitations/server/operations/preview.ts` and `accept.ts` (`redact: ['id']`, `auditOrganization`, conditional update); the `members-roles` handler of `invitations.accepted` (insert when absent); regenerate.
- [X] T040 [US3] Web: `app:apps/web/src/invitations/web/pages/accept.tsx` (detail page `/invitations/accept/:id` on `invitations.preview`, with state and `signedInAsInvitee` value texts; the accept action's input uses `secretFromPath()` from `app:apps/web/src/invitations/web/secret.ts`, its `then` goes to `/organizations/<organizationId>`, its refusals have texts; signed out, the action's 401 goes to sign-in and back), the header's switch on that page, texts in both languages, page-state tests and a unit test of `secretFromPath()`.

---

## Phase 6: Size checkpoint

- [X] T041 Record in `specs/006-ref-app-identity-tenancy/work-log.md` the work done, the hours so far and what is left, and compare the projection with size M (10 days; estimate 11.6, range 9.95 to 14.25). If over, take research R13's cuts in order (the switcher in the header, then changing a member's role; owner answers Q5 and N3 a), edit the spec as each cut requires (FR-006 and FR-018; FR-008 and Story 5), and record which. The work both cuts remove comes after this task (T049, T050).

---

## Phase 7: User Story 4 - No one sees or changes another organization's data (P1)

**Goal**: the isolation suite, the permission matrix and the audit rule over every operation; rule
4's isolation check.

**Independent test**: the suite passes; remove one case and it fails naming the operation.

- [X] T042 [US4] Write `app:apps/api/test/isolation.db.test.ts` with `isolationSuite`: the seed (two organizations with owners, members, invitations; a generated test password), a case for every operation so far, the secret-keyed cases of preview and accept, exemptions with reasons (`auth.sign-up`, `auth.sign-in`, `auth.sign-out`, `auth.me`, `system.health`), and the switch case (`contracts/isolation-suite.md`).
- [X] T043 [US4] Write `app:apps/api/test/permissions.db.test.ts` with `permissionMatrix` and the table of FR-008 (owner, member, signed out) for every operation so far.
- [X] T044 [US4] Write `app:apps/api/test/audit.db.test.ts` (FR-017): it lists the app's commands from the assembled app and calls each once with valid input; each writes exactly one audit entry with the operation, the user, the organization (the caller's, or the new or joined one for sign-up and accept) and the subject where the command has a record; queries write none; a refused call writes none; a failed sign-in writes its entry (research R2); no audit row holds a password, a session token or a secret.
- [X] T045 [US4] Prove the completeness check on the app: temporarily remove one case in a scratch copy, see the suite fail naming it, and record it in `evidence.md` (the repository copy is never weakened).
- [X] T046 [US4] Run the app's whole module test suite in WSL; fix any leak in the operation (never in the test); record the results.
- [X] T047 [US4] Rule 4 handover (plan): add a check entry `isolation` that names rule 4 (tool: docker; it runs `app:apps/api/test/isolation.db.test.ts` and `permissions.db.test.ts`) to `app:codebase.checks.json` and to `templates/web-business/codebase.checks.json` (with a starter `templates/web-business/apps/api/test/isolation.db.test.ts`, `system.health` exempt, and the template's `vitest.db.config.ts` and Testcontainers pins), released as the next template version with its pins, including the CI step list pinned in `packages/cli/tests/shell-ci.e2e.test.ts`. If 005b has not landed: `notBuilt` `{ "rule": "4", "spec": "005b" }` becomes `{ "rule": "4", "part": "static guard", "spec": "005b" }` and `ruleInfo.4` gets `{ "part": "isolation test" }`. If 005b has landed: remove its `{ "rule": "4", "part": "isolation test", "spec": "006" }` entry and `ruleInfo.4.part` in the template, the app and the toolkit's list (the package's isolation-suite test, tagged `[rule 4]`), and edit 005's `specs/005-architecture-checks-verify/contracts/check-list.md` and `contracts/evidence-report.md` in place. Run the app's CI and `codebase verify` on the app.

---

## Phase 8: User Story 5 - Manage members and switch organizations (P2)

**Goal**: member list and page, remove, leave, last-owner rule (changing a role and the header switcher were cut at T041).

**Independent test**: promote, remove (access lost at once), and the last owner cannot go.

- [X] T048 [P] [US5] Write failing tests in `app:apps/api/src/members-roles/tests/members.db.test.ts`: list (with `limit` and `offset`) and get for owner and member; remove by the owner; leave; the last owner cannot be removed or leave (`conflict`), also with two concurrent requests (the owner-row lock, research R7); a member of another organization is `not_found`; remove and leave record the member as the audit subject (change role cut at T041). Turned green by T049.
- [X] T049 [US5] `app:apps/api/src/members-roles/server/operations/list.ts`, `get.ts`, `remove.ts`, `leave.ts` (`change-role.ts` cut at T041) (the last-owner check under `SELECT … FOR UPDATE` on the owner rows through `ctx.db`, filtered by the caller's organization, research R7); regenerate; add their isolation cases and permission rows to T042's and T043's files.
- [X] T050 [US5] Web: `app:apps/web/src/members-roles/web/pages/members.tsx` (list page with role values, row → member), `member.tsx` (detail page with the remove action and its refusal texts), the leave action on the organization page, texts in both languages, page-state tests (make owner, make member and the header switcher cut at T041).

---

## Phase 9: User Story 6 - Screens in Arabic and English (P2)

**Goal**: every page, every applicable state, both languages; the guard.

- [X] T051 [US6] Complete and check the page-state tests for all ten pages of `contracts/screens.md` in both languages, plus the test that each page's not-applicable entries agree with the API description (004b FR-008); fix gaps.
- [X] T052 [US6] Guard tests: a signed-out visit to each signed-in page, including the form page `/invitations/new`, goes to sign-in and returns there after sign-in; the header renders right to left in Arabic.

---

## Phase 10: Polish and cross-cutting concerns

- [X] T053 End-to-end flows 1–3 in `app:e2e/flows.spec.ts` (Playwright): sign up and create an organization; invite by email and read the link through Mailpit's HTTP API; accept as a new person; once in Arabic and once in English. Measure SC-004 (email within 30 s) and SC-005 (sign-up within 2 min, sign-in within 30 s). Wire it into the app's `e2e` step with Mailpit in the CI compose project.
- [X] T054 Run the app's full CI in WSL (`node scripts/checks.mjs`) and record it in `evidence.md`.
- [X] T055 Rule 4 exceptions: if 005b's `arch/tenant-access` exists in the app's lint, add `arch.exception(...)` entries with reasons for the tenant-table access listed in research R7 in `app:eslint.config.js`; otherwise record in `work-log.md` that they are due when 005b lands.
- [X] T056 Record the cross-spec notes in `work-log.md` (plan, Risks 3): for 005b, composite unique constraints are now declarable, `reference/` must be ignored by toolkit verify, the rule 4 exceptions of T055, the state of the rule 4 handover (T047).
- [X] T057 Evidence (FR-023): the bootstrap evidence report for the toolkit and the app (typecheck, tests, Semgrep with no high finding, jscpd), or `codebase verify` evidence if 005b is Done by then, plus `codebase verify` on the app with its Markdown summary, in `evidence.md`.
- [X] T058 Independent review: a fresh agent reviews the package changes and the `auth`, `invitations` and resolver code first (security), then the rest, against the spec and contracts; fix every accepted critical and high finding with a test; record the rest with reasons in `work-log.md`.
- [X] T059 Close out `work-log.md` (follow-ups: password reset, email verification, the 005b notes; release-age facts of the new packages; resume note) and the app's `README.md`; remove the WSL folders and compose projects this spec created.
- [ ] T060 OWNER: run the app's hosted CI once, when a repository exists for it (a login).
- [ ] T061 OWNER: log the hours for 006 in `work-log.md` and compare them with size M (SC-008).
- [ ] T062 OWNER: after T001 to T061 (or the owner's decision to skip T060), mark 006 Done in `specs/001-v1-roadmap/spec.md`.

---

## Dependencies and execution order

- **T001** blocks everything from T004 on.
- **Phase 2** blocks every story: T006–T019 before T020; T020 before T021; T021 before T022.
- **US1** before US2 and US3 (sign-in, organizations, memberships); T029 before T030 (the tables
  exist first); T030 before any task that relies on the owner invariant. **US2** before **US3**.
- **T041** after US3, before US5 (the work the cuts remove).
- **US4** after US3; from then on, each new operation brings its isolation case and matrix row
  (US5's T049).
- **US5** after US4. **US6** after US5 (all pages exist).
- **Phase 10** after all stories. T060–T062 last.

### Parallel opportunities

- T006, T008, T010, T012, T014, T016, T018 (different test files), then their implementations.
- T023 and T024 while T025 runs.
- T033 alongside T034; T038 alongside T039's start.
- T048 any time after US4.

## Implementation strategy

- **MVP**: Phases 1–2 and US1 (sign-up, sign-in, the real actor, the owner invariant) prove the
  package changes on a real app.
- **Then** US2 and US3 (flows 2 and 3), the size checkpoint, US4 (isolation, audit, gate G1's core,
  rule 4's isolation check), US5, US6, and the end-to-end flows.

## Counts

| Phase | Tasks | OWNER |
| --- | --- | --- |
| Phase 1, Setup | 4 | 3 (T001, T002, T003; all done) |
| Phase 2, Foundational | 18 | 0 |
| US1 | 10 | 0 |
| US2 | 5 | 0 |
| US3 | 3 | 0 |
| Phase 6, Size checkpoint | 1 | 0 |
| US4 | 6 | 0 |
| US5 | 3 | 0 |
| US6 | 2 | 0 |
| Phase 10, Polish | 10 | 3 (T060, T061, T062) |
| **Total** | **62** | **6** |
