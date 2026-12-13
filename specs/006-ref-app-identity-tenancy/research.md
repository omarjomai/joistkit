# Research: Reference App #1, Identity and Tenancy (spec 006)

**Date**: 2026-12-10 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

**How this was done.** Documents only: the shipped code of specs 004 and 004b was read, and a few
library facts were checked with web searches on 2026-12-10 (sources at the end). Nothing was
installed or run. No prototype exists. Revised the same day after the first read-only analysis and
the owner's answers (section 4).

**Markers**
- **[UNPROBED]** marks a design point nobody has run. A task proves it before work builds on it.
- **Read** means confirmed by reading the shipped code.
- Every effort figure is an estimate.

## 1. What 006 builds on (read, 2026-12-10)

- **Actor** (`packages/primitives/src/actor.ts`): `{ userId, organizationId, permissions }`,
  provider-neutral. `createServer(app, { db, actorResolver })` takes `actorResolver: (req) => Actor`;
  the default is `anonymousActor`. Spec 004 left the real resolver to 006.
- **Policies** (`policy.ts`): `can('<module>.<action>')`, `publicAccess`, `signedIn`. A refused
  policy is `forbidden` (HTTP 403) whether the caller is signed out or lacks the permission.
- **Router** (`router.ts`): one Express router built from the operations. A handler returns its
  output, which the router sends as JSON. **An operation cannot set a response header or cookie.**
  GET and DELETE read a flat input from the query string; POST, PUT and PATCH read a JSON body
  (`app.ts`). An operation may set `http: { method, path }`; commands default to POST, queries to
  GET.
- **Errors** (`errors.ts`, `index.ts`): the body is `{ error: { code, message, issues?, retryable? } }`
  with codes `validation`, `forbidden`, `not_found`, `conflict`, `unavailable`, `internal`. There is
  no field for a reason or sub-code. Apps can throw only `NotFound`, `Conflict` and `Unavailable`
  (the only error classes exported); `Forbidden` is raised by the executor itself.
- **Entities** (`entity.ts`): `defineEntity({ module, name, columns, tenant?, sensitive? })`. Every
  entity gets a uuid `id`; a tenant entity also gets `organization_id`, **a text column** with an
  index, a reserved name that `columns` cannot redefine, and no foreign key. Column builders give
  single-column `.unique()` and `.references()`. **There is no way to declare a unique constraint
  over several columns, a CHECK constraint or a trigger.** `sensitive` fields are left out of the
  output schema and redacted in audit entries.
- **Audit** (`executor.ts`, `app.ts`, `module.ts`): an operation writes one entry, in its
  transaction, only when `op.audit` is true; the default is the module's `auditCommands` for
  commands, and **`auditCommands` defaults to false**. The entry stores the operation, the actor's
  `userId` and **`organizationId` at call time**, a `subject_id` (`id` of the output, else `id` of
  the input) and **the validated input**, with entity `sensitive` field names redacted. A sign-in
  input field named `password` is not an entity field, so it would be stored as given.
- **Transactions** (`executor.ts`): the policy check, then one `store.transaction`: the handler,
  the handlers of the events it emits, the output check and the audit entry. **Any throw rolls
  everything back**, including rows the handler wrote before throwing.
- **Events** (read): `ctx.emit` runs each handler with a context built from the same transaction,
  and that context has `emit` too, so an event emitted by a handler runs its own handlers in the
  same transaction; a handler's error is the operation's outcome.
- **Jobs**: enqueued in the operation's transaction; each attempt runs in its own transaction as
  the enqueuing actor (stored with the job), with `ctx.tenant(...)`; retried up to `maxAttempts`.
  The payload is stored as JSON in `codebase_jobs` and kept after the job is done. No schedules.
- **Web pages** (004b, read): a **list page** sends `limit` and `offset` to a GET whose output has a
  rows array and which has no `id` input; its row action only opens a detail page (`:id`), and its
  page actions are links. A **detail page** has a path with `:id`, loads a GET whose only required
  input is `id` (sent as `?id=` in the query string), and runs **actions**: a POST whose input a
  function builds from the record. A **form page** posts its fields, then goes to `then` (a path,
  or a function of the output). Failures: 403 shows the no-permission state; other 4xx show **the
  server's message** at form level or as the action's error; 5xx the error state. There is no
  signed-out state and no route guard; 004b left "route guards based on sign-in" to 006.
- **Template**: one port serves the API and the built web app (`main.ts`), so the browser and the
  API share one origin in the container. The web client is `openapi-fetch` (same-origin requests
  send cookies by default). The API writes no request log (no access-log middleware in the
  template or the primitives).
- **Package tests** (read): the root `vitest.config.ts` runs only `packages/primitives/tests/unit/**`
  and `tests/misuse/**` and `packages/web-primitives/tests/unit/**` and `tests/misuse/**`;
  `vitest.e2e.config.ts` runs `packages/primitives/tests/db/**/*.e2e.test.ts` (Testcontainers, in
  WSL). Tests that today expect 403 for a signed-out caller: `tests/db/operations.e2e.test.ts` (the
  GET with a null actor, which `tests/fixture/actor.ts` turns into `anonymousActor`); the status
  table in `tests/unit/errors.test.ts`; the generated fixture `tests/fixture/web/generated/` and the
  template's `apps/web/src/generated/` list the error codes. `tests/unit/router.test.ts` keeps 403:
  its resolver gives `testActor()` (a signed-in user) when the request has no header.
- **Module boundaries** (read, the template's `.dependency-cruiser.cjs`): a module is a folder
  directly under `apps/api/src` or `apps/web/src`; it imports another module only through
  `server/public.ts` or `web/public.ts`. A **web module may not import the generated client's values
  or a request library** (rule 6): it only declares pages and slot fills. Files directly under
  `apps/web/src` (`main.tsx`, `pages.ts`, the template's `start-page.tsx`) are the app's wiring and
  may fetch through the generated client.
- **Module configuration** (read, `module.ts`, `app.ts`): `.configure(value)` is validated at start,
  but no handler, job or resolver can read the value at run time.
- **Form controls** (read, `packages/design-system/patterns/src/form-page.tsx`): `text`,
  `long-text`, `number`, `yes-no`, `choice`. There is no password control. A detail page's action,
  on success, only reloads the record; it has no hook to go elsewhere (`detail-page.tsx`). List and
  detail pages show a field's value as the server sends it.

## 2. Decision D3: how sign-in works (decided: a)

The roadmap's Decision Register: D3 "Auth: library-based sessions vs external provider", owned by
006. **The owner answered a on 2026-12-10** (with Q2 a: own session code on Node's standard library).
The comparison that led to it:

| | a) Sessions in the app's own database (chosen) | b) An external identity provider |
| --- | --- | --- |
| What it is | The app stores users, password hashes and sessions in its own PostgreSQL, through its own operations. A browser holds a session cookie. | A hosted service (for example Auth0, Clerk or WorkOS) or a self-hosted server (for example Keycloak) signs people in; the app trusts its tokens and keeps only a user row. |
| Fits the constitution | Users, sessions and the actor stay inside modules built with the primitives (Principles II, III, IV). Every sign-in step is an operation with a policy, an audit entry and a test. App #2 reuses the same `auth` module unchanged (Gate 4). | The sign-in steps happen outside the primitives, so they get no policy, audit or module tests of ours. The `auth` module of spec 009 becomes an adapter. |
| CI and tests | Runs fully offline: no account, no key, no network. | A hosted provider needs an account, keys and network in CI. A self-hosted server adds a container to every app and test run. |
| Screens | Our design-system pages, in Arabic and English, with all states (Principle V). | The provider's pages or UI kit, styled outside the design system. |
| Cost and lock-in | No running cost. Code we own and must keep secure (small surface, standard algorithms, tests). | A monthly fee per active user for hosted services; migrating users out later is hard. |

**Which code (Q2, answered a).** Our own session code on Node's standard library, following the
session design of the Lucia project, which its maintainer deprecated as a library in March 2025 and
now publishes as a guide. Password hashing uses `node:crypto` (R2). No new dependency for accounts
or sessions. Not chosen: the Better Auth library (its own tables, routes and organization plugin
would bypass the primitives and overlap the modules 006 builds for spec 009).

## 3. Plan decisions

### R1. Sessions

- **Token**: 32 random bytes from `crypto.randomBytes`, sent to the browser base64url-encoded. The
  database stores only its SHA-256 hash (a stolen database gives no usable session).
- **Cookie**: name `session`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when the app's public
  URL is `https` (config `APP_URL`), and **`Max-Age` of 400 days**, the longest that browsers keep a
  cookie. The cookie value never changes during a session, so renewal needs no new cookie: **the
  server-side expiry decides** (first analysis H7).
- **Lifetime** (FR-005, second analysis I8): a session expires 30 days after it was created or last
  renewed; when a request arrives with less than 15 days left, the server moves the expiry to 30
  days from now. **It never lives more than 400 days after sign-in** (`created_at`; the cookie's
  lifetime too): the server refuses and deletes it then, whatever the renewals. A session not used
  for 30 days is refused and deleted when seen. Sign-out ends it.
- **Sign-out** deletes the session row and clears the cookie.
- **Cross-site requests** (FR-005): `SameSite=Lax` stops other sites' state-changing requests from
  carrying the cookie in current browsers. As a second guard, the router refuses **every request
  whose method is not GET** (POST, PUT, PATCH, DELETE) that carries the session cookie when its
  `Origin` header is missing or differs from `APP_URL`'s origin: outcome `forbidden`, message "Cross-
  site request refused" (first analysis M3). 0.3.0 also refuses at assembly a command declared with
  method GET, so no state change can travel as a GET.
- **How an operation starts or ends a session**: package change R5 item 1.

### R2. Passwords and the throttle

- **Algorithm**: scrypt from `node:crypto` (stable), with the OWASP parameters for scrypt: N = 2^17,
  r = 8, p = 1, a 16-byte random salt, a 64-byte key. That needs about 128 MiB of memory per hash,
  so `maxmem` is set to 256 MiB. Stored as `scrypt$<N>$<r>$<p>$<salt>$<hash>` so the parameters can
  change later.
- **Not chosen**: Argon2id (OWASP's first choice). Node has `crypto.argon2()` since 24.7.0, but it
  is marked experimental; the toolkit pins Node 24. Revisit when it is stable.
- **Comparison** with `crypto.timingSafeEqual`. **A sign-in for an unknown email does the same work**
  as one with a wrong password: one scrypt hash with the same parameters (against a fixed dummy
  hash), so the response time does not reveal whether the email exists. A test counts the hash calls
  for both cases (FR-003; a timing threshold would be flaky).
- **Memory**: each hash needs about 128 MiB, so `password.ts` runs at most 4 hashes at once (a small
  in-process queue); further sign-ins wait. Recorded limit: the hash runs inside the operation's
  transaction, so a waiting sign-in holds a pooled connection.
- **Limits** (FR-002): 12 to 128 characters; no other composition rule.
- **Hash time** (proved 2026-12-10, T025): median 257 ms in WSL and 253 ms in the app's container,
  inside the 50 to 400 ms target, so N stays 2^17 (`evidence.md` row 23).
- **Throttle** (FR-004): an `auth_failed_sign_in` row per failed password check (email, time).
  Before checking a password, count the failures for that email in the last 15 minutes; at 5 or
  more, the attempt is refused without a password check when the last failure is less than 1 minute
  old (a refused attempt adds no row). Rows older than one day are deleted at each sign-in. **The
  sign-in first takes a transaction lock for that email** (`pg_advisory_xact_lock` on a hash of
  `sign-in:<email>`, through `ctx.db`), so parallel attempts for one email are counted one after the
  other and cannot pass the throttle together (second analysis D1). No index on the table: it holds
  at most one day of failures.
- **A failed sign-in must keep its row** (first analysis H1): a throw rolls the transaction back,
  so `auth.sign-in` never throws for a wrong email, a wrong password or the throttle. It writes the
  failure row and returns `{ id: null, sessionToken: null }`; the transaction commits, and the
  router answers 401 without a cookie (R5 item 1). The call is allowed (the operation is public), so
  it is not a "refused call" of FR-008: its outcome is "not signed in", and it records the attempt:
  the failure row and its audit entry (operation `auth.sign-in`, user, organization and subject
  null, input with the email and `password` redacted).

### R3. The actor resolver and the organization a request acts in

- **The resolver lives in the `members-roles` module** (`members-roles/server/actor.ts`, exported
  from its `server/public.ts` as `createActorResolver({ roles, db })`), so tenant isolation's core is
  module code with module tests (constitution IV; second analysis C1, D3). `members-roles` already
  depends on `auth`, so it can call `auth`'s public `findSession` (cookie token → session and user,
  with renewal) and `setSessionOrganization`; there is no cycle (R6). Writes to the session row
  happen inside `auth`'s functions (rule 2). `main.ts` only passes
  `createActorResolver({ roles, db })` to `createServer`.
- **Tests through HTTP** (second analysis D4): the isolation suite and the matrix call operations
  with fixed actors, so they never run the resolver. `apps/api/test/actor.db.test.ts` runs the real
  server with cookies: renewal, the 400-day limit, switching to an organization the person belongs
  to (they act there) and to one they do not (nothing changes), a removed member, sign-out.
- Steps: read the `session` cookie (`readSessionToken(req)`, R5 item 1) → hash → find the session →
  check expiry (renew if due) → the user → the organization the session acts in → the membership →
  the role → the permissions. The actor also carries the session's id (R5 item 1), so sign-out and
  switching know which session to change.
- **Which organization**: the session's `organization_id`. When it is null (just signed up, just
  accepted, or removed), the resolver takes the user's oldest membership and stores it on the
  session. A user with no membership acts with `organizationId: null` and no permissions.
- **Permissions**: a fixed map from role to permission names, in the app root's `roles.ts`, passed
  to `createActorResolver({ roles, db })` in `main.ts` (module configuration cannot be read at run time,
  section 1). It is the app's because spec 007 adds its permissions to both roles and app #2 sets its
  own.
- **Removed member** (Edge Cases, second analysis D2): the resolver finds no membership for the
  session's organization, clears it, and **that request acts in no organization**, so a tenant
  operation is refused (403) and nothing happens in another organization. The next request has no
  session organization and falls back as above.
- **Switching** (FR-006): `auth.switch-organization` stores the requested organization on the
  caller's session. It does not read memberships (no module cycle); the resolver checks the
  membership on the next request and falls back as above when there is none, so a switch to an
  organization the person does not belong to grants nothing. An isolation case and a unit test
  prove it. The session's organization is therefore not a reference and not an invariant: a stale
  or unknown value grants nothing (first analysis H3).

### R4. Sign-up, sign-in and sign-out as operations

| Operation | Policy | Session | Notes |
| --- | --- | --- | --- |
| `auth.sign-up` | `publicAccess` | starts | name, email, password, language, optional organization name. Creates the user; with an organization name, emits `auth.signed-up`, whose handler in `organizations` creates the organization and emits `organizations.created`, whose `members-roles` handler creates the owner membership (R6). Output `{ id, organizationId \| null, sessionToken }` |
| `auth.sign-in` | `publicAccess` | starts | never throws for bad credentials or the throttle (R2); a failure returns a null token |
| `auth.sign-out` | `signedIn` | ends | |
| `auth.me` | `publicAccess` | | the signed-in user (name, email, language), or null |
| `auth.switch-organization` | `signedIn` | | stores the organization on the session (R3) |
| `members-roles.mine` | `signedIn` | | the caller's organizations with their roles, the active one, and the active permissions; the header reads it |

- **Taken email at sign-up** (owner answer 7a): refused with `conflict` "An account with this email
  already exists." This reveals that the email has an account; it is a recorded limit, closed only
  by email verification at sign-up (out of scope). Sign-in stays neutral (R2). A concurrent sign-up
  race on the same email ends in the unique constraint, which the primitives also map to `conflict`.
- **A blank organization name** on `/sign-up` (a form page leaves a blank optional field out)
  creates the account without an organization; the person sees "You belong to no organization yet"
  and can be invited (spec Edge Cases).
- The email is normalized (trim, lower case) before every comparison and stored normalized.
- **Audit** (FR-017): every command of `auth` is audited (`auditCommands: true`); `password` is
  redacted (R5 item 4). The sign-in entry's `subject_id` is the user's id on success (the output's
  `id`) and null on failure; its `user_id` is null (the caller was signed out). The sign-up entry
  records the new organization through `auditOrganization` (R5 item 10, owner answer N1 a).

### R5. Changes to spec 004's and 004b's packages (owner answers Q4 a and, on 2026-12-10, P1, P2, N1, N2 a)

006 is the first consumer of sign-in, so it adds what the primitives lack. Each change is small,
general, tested in the package, and needed by more than this app (spec 009's modules and app #2).
They are released together as `@codebase/primitives` 0.3.0, `@codebase/web-primitives` 0.2.0 and
the design-system patterns package (one new control), in one template release. Items 1–6 are the six
features of answer Q4 a; items 7–10 were approved on 2026-12-10 after the second analysis.

1. **Start and end a session from an operation.**
   - `defineOperation` gains an optional `session: 'start' | 'end'`, for commands only.
   - With `'start'`, the output schema must contain `sessionToken: string | null`, else assembly
     fails. A string: the router sets the cookie (R1) and leaves the field out of the JSON body and
     of the generated API description. Null: the transaction has committed, and the router answers
     **401 `unauthenticated`** ("The sign-in was not accepted.") with no cookie (R2).
   - With `'end'`, the router clears the cookie after a successful call.
   - The cookie name and attributes are constants of the package; `createServer` gains `publicUrl`
     (the `Secure` flag and the origin of the Origin check) and **refuses to start** when the app has
     a `session` operation and no `publicUrl` (the check cannot live in `assemble`, which the
     generator also runs without server options). The Origin check covers every method but GET; a
     command declared with GET fails assembly.
   - The package exports `readSessionToken(req)` for the app's resolver.
   - The actor gains `sessionId: string | null`, set by the resolver, so an `'end'` operation and
     the switch know the caller's session; jobs store it as null.
   - Keeping `sessionToken` out of the OpenAPI output while the handler's output type keeps it:
     **proved** (T007, `evidence.md` row 5): the generator drops it from `session: 'start'` outputs.
2. **A signed-out outcome.** When the actor has no user and the policy is not `publicAccess`, the
   executor fails with a new outcome `unauthenticated` (HTTP 401) instead of `forbidden`. The error
   body format is unchanged; the code list gains `unauthenticated`. Tests that expect 403 for a
   signed-out caller change to 401 (section 1 names them); 403 stays for a signed-in caller without
   the permission.
3. **Unique constraints over several columns.** `defineEntity` gains `unique?: [[col, col, ...]]`,
   turned into named unique constraints. Needed for one membership per user and organization, and
   one pending invitation per organization and email (R7). Spec 005b's rule 11 check lists
   "composite keys cannot be declared yet"; whichever of 005b and 006 lands second makes its reader
   read the option (005b `contracts/constraints-check.md`, Limits).
4. **Redact operation inputs.** `defineOperation` gains `redact?: string[]` (top-level input field
   names) whose values are stored as `"[redacted]"` in the audit entry, in addition to the entities'
   sensitive fields; **a redacted field is never used as the entry's `subject_id`**. A package test
   asserts that no audit row of a test app contains a password or a secret.
5. **The isolation test suite** (R9) as a testing entry of the package
   (`@codebase/primitives/testing`), so 007 and the modules of 009 reuse it unchanged (FR-015).
6. **Web: signed-out pages.** `@codebase/web-primitives` 0.2.0 adds the `PagesProvider` prop
   `onUnauthenticated(path)`:
   - a 401 on a list or detail page's load, or on a detail page's action, calls it (the app sends
     the person to sign-in with a return path); the page renders nothing meanwhile;
   - a 401 on a form page's submit is shown at form level, like other 4xx (with the page's own text,
     item 9), and does not call it (the person may be on the sign-in form itself);
   - the no-permission state stays for 403. Without the prop, a 401 shows the error state.
7. **A password control** (owner answer P1 a): the design-system form pattern and web-primitives
   form pages gain `control: 'password'` for string fields: a masked input with
   `autocomplete="current-password"`, or `"new-password"` when the page says so. The value is never
   kept after the submit.
8. **`then` on detail actions** (owner answer P2 a): a detail page's action may give
   `then: (output) => string`; after success the page goes to that path instead of reloading. Used
   by the accept page (R8).
9. **Per-page texts in both languages** (owner answer N2 a): form pages and detail actions take
   `refusals?: { [code]: Text }` (for `unauthenticated`, `not_found`, `conflict`), shown instead of
   the server's message; list columns and detail fields take `values?: { [value]: Text }` to show a
   fixed value (a role, a state) in the page's language.
10. **Choose the audit entry's organization** (owner answer N1 a): `defineOperation` gains
    `auditOrganization?: (output) => string | null`; when given, the audit entry records that
    organization instead of the caller's. Used by `auth.sign-up` and `invitations.accept`.

**Alternative rejected**: keep the packages unchanged and do sessions in app code. A hand-written
route for sign-in breaks rule 5 (005's `arch/no-handwritten-route`), a token in browser storage is
readable by page scripts (FR-005), and every app would copy the redaction and the isolation suite.

### R6. Modules of the app, their public functions, and who writes what

The app's identity code is split into the five future modules (FR-021), so spec 009 can extract
them. Each writes only its own tables (rule 2); cross-module writes go through events. A server
module exposes `server/public.ts`, a web module `web/public.ts` (the template's dependency rules).

| Module (folder under `apps/api/src/` and `apps/web/src/`) | Owns | `server/public.ts` | `web/public.ts` | Depends on |
| --- | --- | --- | --- | --- |
| `auth` | `auth_user`, `auth_session`, `auth_failed_sign_in` | `users` (entity, for references), `findSession`, `setSessionOrganization`, `usersByIds` (name, email, language), `userIdByEmail`; event `signedUp` | the sign-up, sign-in pages; `nextPath()` | none |
| `organizations` | `organizations_organization` | `organizations` (entity), `organizationsByIds` (name, slug); event `created` | the organization page | `auth` (event) |
| `notifications-email` | no table | `sendEmail({ to, template, language, values })` (SMTP), the templates | none | none |
| `invitations` | `invitations_invitation`; job `invitations.send` | events `created`, `accepted` | the invitation pages; `secretFromPath()` | `auth` (entity, names, languages), `organizations` (entity, names), `notifications-email` |
| `members-roles` | `members_roles_membership` | `createActorResolver({ roles, db })`, `membershipOf`, `membershipsOf` | the member pages | `auth`, `organizations`, `invitations` (events) |

- **Event chain at sign-up**: `auth.signed-up` → `organizations` creates the organization and
  emits `organizations.created` → `members-roles` creates the owner membership. All in the
  sign-up's transaction (section 1, read).
- **Imports between modules** go through each module's `public.ts` (rule 1, which 005 checks); a
  foreign key to another module's table imports that module's entity from its `server/public.ts`.
  The app root (`app.ts`, `roles.ts`, `main.ts`, and on the web `main.tsx`, `pages.ts`, the header)
  may import every module's public files.
- **No cycle**: `auth` ← `organizations` ← `invitations` ← `members-roles`; `notifications-email` ←
  `invitations`. `invitations` never imports `members-roles`:
  - `invitations.create` emits `invitations.created`; the `members-roles` handler throws `Conflict`
    ("already a member") when a user with that email belongs to the organization, which rolls the
    whole call back.
  - `invitations.accept` emits `invitations.accepted`; the handler creates the membership, or keeps
    the existing one (insert when absent), which makes acceptance idempotent.

### R7. Tenancy, constraints and the two invariants (FR-007, FR-014; rules 4 and 11)

| Table | `tenant` | Why |
| --- | --- | --- |
| `auth_user`, `auth_session`, `auth_failed_sign_in` | no | a person, not organization data |
| `organizations_organization` | no | it is the tenant |
| `members_roles_membership` | **yes** | organization data; read by organization for the member list |
| `invitations_invitation` | **yes** | organization data |

- **Reads across organizations** that cannot use `ctx.tenant(...)`, because the actor is not yet in
  the organization:
  - the resolver (`members-roles/server/actor.ts`) and `members-roles.mine` read the caller's own
    memberships (by `user_id`);
  - `invitations.preview` and `invitations.accept` find an invitation by its secret and update it;
  - the `members-roles` handler of `organizations.created` writes the first membership of a new
    organization, and its handler of `invitations.accepted` writes the new member's membership in
    the invitation's organization (the actor does not act there yet);
  - the `members-roles` handler of `invitations.created` reads the organization's memberships by
    email (it runs as the inviting owner, so `ctx.tenant` would do; it uses it);
  - the last-owner check of `members-roles.remove` and `leave` (`change-role` was cut at T041) locks the owner rows
    through `ctx.db`, filtered by the caller's organization, because `ctx.tenant(...)` has no
    row-lock option (read, `context.ts`).
  - (as built, 2026-12-10) the conditional updates of `invitations.create` (resend), `revoke`,
    `accept` and the `invitations.send` job, and the `total` counts of `members-roles.list` and
    `invitations.list`, go through `ctx.db` filtered by the caller's organization (or, for accept,
    by the secret's hash), because `ctx.tenant(...)` has no conditional update and no count.
  These are the only places that touch a tenant table outside `ctx.tenant(...)`. Each filters by the
  user, the secret, the event's organization or the caller's organization, has an isolation case or
  a module test, and is listed in the plan. When spec 005b's rule 4 static guard exists, each file
  gets an `arch.exception(...)` entry with that reason (005b FR-003).
- **Declared constraints** (through `defineEntity`): email unique; session token hash unique;
  membership unique over (`organization_id`, `user_id`); invitation token hash unique; invitation
  unique over (`organization_id`, `email`, `pending`), where `pending` is `true` while pending and
  null otherwise (PostgreSQL treats nulls as distinct, so only one pending row per address); foreign
  keys to `auth_user` from `auth_session.user_id`, `members_roles_membership.user_id`,
  `invitations_invitation.invited_by` and `accepted_by`.
- **What cannot be declared** (first analysis H3): a foreign key from a tenant table's
  `organization_id` (a text column the primitive adds, against the organizations' uuid key), and
  "an organization always has an owner" (no CHECK or trigger in the primitives).
- **Both are database constraints all the same** (constitution IV, first analysis C1): two
  hand-written migrations, made with `drizzle-kit generate --custom` (an empty SQL file in the
  migration journal, no snapshot change), hold **deferred constraint triggers**
  (`CREATE CONSTRAINT TRIGGER … DEFERRABLE INITIALLY DEFERRED`), checked at commit:
  - `members-roles` migration: (a) after an insert or an update of `organization_id` on a
    membership, its organization exists (`organizations_organization.id::text`); (b) after an
    update or delete of a membership, its organization, if it still exists, has an owner row; (c)
    after an insert into `organizations_organization`, the new organization has an owner row. Each
    check first locks the organization's membership rows (`FOR UPDATE`), then counts, so two
    transactions that each remove a different owner are serialized at commit and the second fails.
  - `invitations` migration: after an insert or an update of `organization_id` on an invitation,
    its organization exists; and a plain CHECK ties the mirror column to the state:
    `(status = 'pending' AND pending IS TRUE) OR (status <> 'pending' AND pending IS NULL)`, so the
    one-pending-invitation constraint cannot be dodged (second analysis C16).
  - Ownership for spec 009: the `members-roles` migration attaches trigger (c) to the
    organizations' table; it belongs to `members-roles` (the module that depends on
    `organizations`) and moves with it.
  A violation raises an error (`23514`), which the primitives report as `internal`: it means a bug,
  because the operations refuse first.
- **The operations refuse first**: `members-roles.remove` and `leave` (`change-role` was cut at T041) lock the
  organization's owner rows (`SELECT … FROM members_roles_membership WHERE organization_id = <the
  caller's organization> AND role = 'owner' FOR UPDATE`, through `ctx.db`, listed above) before
  counting, and refuse with `conflict` "An organization must keep at least one owner." Two
  concurrent requests are serialized there, so the second gets the `conflict`, not the trigger's
  error.
- Organizations are never deleted in v1 (spec Out of Scope); the spec that adds deletion adds the
  matching guard.
- **Proved for `members-roles` on 2026-12-10** (T030, `evidence.md` rows 25 and 26: `postgres:17` and PGlite
  0.4.6, and a following `db:generate` writes nothing; 005b's drift check does not exist yet); the
  `invitations` migration is proved the same way in T035. What was proved:
  - PL/pgSQL and constraint triggers run on PGlite, which 005b's rule 11 check uses to apply the
    migrations, and on `postgres:17`;
  - `drizzle-kit generate --custom` keeps the journal and snapshots consistent, and a later
    `db:generate` writes nothing new;
  - 005b's drift check (`db:generate would write …`) reports nothing for them.
  **Fallback** if one fails: keep only the application checks, and the owner decides the deviation
  from constitution IV (it is not decided here).

### R8. Invitations

- **Secret**: 32 random bytes, base64url; only its SHA-256 hash is stored (FR-010). The link is
  `APP_URL/invitations/accept/<secret>`, because a 004b detail page takes its record `id` from its
  path (section 1).
- **The secret is created when the email is sent** (first analysis H6): `invitations.create` saves
  the invitation with no secret (`token_hash` null) and enqueues the job `invitations.send` with only
  `{ invitationId }`. The job (in `invitations`, which owns the table) reads the invitation through
  `ctx.tenant`; if it is no longer pending it ends quietly; otherwise it makes a new secret, stores
  its hash, and calls `notifications-email`'s `sendEmail`. The secret is never in a job payload, an
  audit row or a log.
- **Resend** (Story 2, scenario 4): `invitations.create` for an address with a pending invitation
  sets its `token_hash` to null at once (the old link stops working in that call), moves its expiry,
  and enqueues the job again.
- **Retries**: a failed attempt rolls back its hash and is retried (5 attempts). If an attempt fails
  after the message left (the commit fails after SMTP accepted it), the retry sends a second email
  with a new link, and only the newest link works. This rare case is recorded (spec Edge Cases).
- **Expiry** (FR-009): `expires_at` = creation (or resend) + 7 days, checked when the secret is
  used. No background sweep.
- **States**: `pending`, `accepted`, `revoked`; "expired" is derived (`pending` and past expiry).
- **Preview**: `invitations.preview` (public, a query with input `{ id }` = the secret) returns the
  organization's name, the inviter's name, the role, the invited email, the state (`pending`,
  `expired`, `revoked` or `accepted`) and `signedInAsInvitee` (true or false when the caller is signed
  in, null when not), so the page can say what happens. An unknown secret is `not_found`. What it
  shows to the holder of a valid secret is by design: the secret is the invitee's (FR-010).
- **No lost update** (second analysis D10): accept, revoke and resend change the row only with a
  conditional update (`… WHERE id = … AND status = 'pending'`, accept also `AND token_hash = …`);
  when no row changes, the operation reads the row again and refuses with its current state.
- **Accept** (FR-012, FR-013): `signedIn`, input `{ id }` = the secret, `redact: ['id']`; the
  invitation is found by the secret; then:
  - accepted by this user → return `{ id: <invitation id>, organizationId }` (idempotent);
  - accepted by someone else, revoked, or expired → `conflict` with the message "This invitation
    was accepted by someone else.", "This invitation was revoked." or "This invitation has expired.";
  - the user's email differs from the invitation's → `conflict` "This invitation is for another
    email address. Sign in with that address." (apps cannot throw `forbidden`, section 1);
  - otherwise mark accepted and emit `invitations.accepted`, whose `members-roles` handler creates
    the membership, or keeps the existing one when the person already belongs (R6).
  The output is `{ id: <invitation id>, organizationId }`; its audit entry records that organization
  (`auditOrganization`, R5 item 10) and the invitation's id as subject, never the secret (R5 item
  4). The accept action's `then` (R5 item 8) goes to `/organizations/<organizationId>`; the header
  switches the session to an organization the person opens and belongs to but does not act in
  (through `auth.switch-organization`), so they land in it (`invitations` does not write `auth`'s
  session table, rule 2).
- **The page knows the state before accepting**: it shows preview's state (expired, revoked,
  accepted) and `signedInAsInvitee`, with value texts in both languages (R5 item 9), so the refusals
  of FR-013 and the wrong-email message come from the page's own texts; accept's `conflict` is the
  backstop, also shown with the page's texts.
- **The secret in URLs** (first analysis M7, recorded, not removed): the secret is in the emailed
  link's path, in the browser's history for that page, and in the preview request's query string
  (`?id=`, the detail page's load). Accept sends it in a JSON body. Mitigations: one use, 7 days,
  only the hash stored, a resend kills it, the app writes no request log, and the server sends
  `Referrer-Policy: same-origin` with every page and file of the web app (`main.ts`, a middleware before
  the web app's files; a referrer policy acts on documents, and the API's JSON answers open nothing),
  so no path leaves the site. Removing it from URLs needs a detail
  page that loads by POST or a page that is not a 004b primitive; neither is planned.
- **Owner checks**: invite, list, view and revoke need `invitations.manage`.

### R9. The isolation test suite (FR-014, FR-015)

- **Shape**: `isolationSuite(app, { db, seed, cases })` in `@codebase/primitives/testing`, run by
  Vitest on Testcontainers PostgreSQL (the module test stack of constitution V).
  - `seed(db)` makes two organizations A and B with records, and returns their ids and actors.
  - `cases` maps every operation name to either a case, `(ids) => input` called as B's owner and as
    B's member with A's identifiers, or `{ exempt: '<reason>' }` for an operation that holds no
    organization data (for example `auth.sign-in`, `system.health`).
- **What it checks per case**: the call is refused (any error outcome) or its output contains none of
  A's identifiers; and a snapshot of every tenant table's A rows, plus A's rows in other tables that
  the seed names (A's organization and people), is unchanged after the call.
- **Completeness**: the suite lists the app's operations from the assembled app; an operation with
  neither a case nor an exemption fails the suite, naming it (Story 4, scenario 2).
- **Secret-keyed operations**: `invitations.preview` and `invitations.accept` take a secret, which B
  cannot know (only hashes are stored). Their cases pass A's invitation **id** (not its secret) and
  a random value: both must be `not_found` (first analysis M5).
- **Permission matrix** (FR-008): a second helper `permissionMatrix(app, { roles, expected })` calls
  each operation as each role and compares allowed and refused with a table.
- **What the suite does not see**: it calls operations with the seed's fixed actors, so the resolver
  (which decides the organization) is proved by `actor.db.test.ts` through HTTP (R3), including the
  switch case.
- **Rule 4's second part**: the suite is the "per-module integration test template" that the
  constitution names as rule 4's enforcer. 005b lists it as rule 4's `isolation test` part, not
  built, spec 006 (owner answer 9a on 005b). 006 replaces that `notBuilt` part entry with a check
  entry that runs the suite: in the template, in the reference app and in the toolkit's own list
  (plan, "Rule 4 handover").
- The snapshot of A's rows across all tenant tables stays fast: **proved** (T015 and T042,
  `evidence.md` rows 12 and 37): on the app, 18 operations (after the size cuts), 26 calls in under
  a second.

### R10. Web: guard, header and pages

- **Where the code lives** (section 1, module boundaries): a web module cannot fetch, so the header
  and the guard are the app's wiring, in `apps/web/src/header.tsx` next to `main.tsx` and `pages.ts`,
  with design-system components (004b left layout chrome out of scope). The pure helpers are module
  code with unit tests: `nextPath()` in `auth/web/next-path.ts` and `secretFromPath()` in
  `invitations/web/secret.ts`, each exported through its `web/public.ts`. The guard is a convenience:
  the server's 401 is the boundary.
- **Guard** (FR-019): signed-in routes are wrapped by the header, which loads `members-roles.mine`;
  a 401 there (or on any page load or action, R5 item 6) sends the person to `/sign-in?next=<path>`,
  and sign-in returns them there. This covers form pages, which make no request when they open.
  Only same-app paths are accepted as `next` (they start with `/`, not `//`).
- **Reading the path in page code**: a form's `then` and the accept action's `input` are app
  functions; where they need the `next` parameter or the secret, they read the page's own location
  through those two helpers.
- **Header**: signed in, the organization name and sign-out (the switcher was cut at T041); the page language is the
  person's stored language (changing it is out of scope, like changing the email). Signed out, a
  language switch and sign-in and sign-up links that keep `next` (the sign-up link goes to
  `/sign-up/invited` when `next` is an accept page). It redirects `/` to the active organization's
  page, or shows "You belong to no organization yet." When the path is `/organizations/<id>` of an
  organization the person belongs to but does not act in, it calls `auth.switch-organization` first
  (R8). The template's start page and its tests (`apps/web/test/start-page.test.tsx`,
  `e2e/start-page.spec.ts`) are replaced by the header's and the pages' tests.
- **Pages** (FR-018, FR-020), all built with 004b's page primitives. 004b's list pages have no row
  commands, so commands on a member or an invitation live on its detail page:

| Path | Page | Built with |
| --- | --- | --- |
| `/sign-up` | Sign up with an organization | form page `auth.sign-up` (password control) |
| `/sign-up/invited` | Sign up from an invitation (no organization name) | form page `auth.sign-up` (password control) |
| `/sign-in` | Sign in | form page `auth.sign-in` (password control) |
| `/invitations/accept/:id` | Accept invitation | detail page `invitations.preview`, action accept with `then` |
| `/organizations/:id` | Organization start page | detail page `organizations.get`, action leave |
| `/members` | Members | list page `members-roles.list`, row → member |
| `/members/:id` | Member | detail page `members-roles.get`, action remove (make owner and make member cut at T041) |
| `/invitations` | Invitations | list page `invitations.list`, row → invitation, page action invite |
| `/invitations/:id` | Invitation | detail page `invitations.get`, actions revoke, send again |
| `/invitations/new` | Invite | form page `invitations.create` |

- The states per page and the reasons for the ones that cannot occur are in
  [contracts/screens.md](contracts/screens.md).
- **Texts**: every page text in Arabic and English (004b's text type), including refusal texts and
  fixed values (R5 item 9).

### R11. Email (FR-010)

- **Module** `notifications-email`: a public function `sendEmail({ to, template, language, values })`
  and its templates (plain text and simple HTML, one per language, in the module's `server/`
  folder). It sends nothing by itself; the `invitations.send` job calls it (R8).
- **Transport**: SMTP through Nodemailer (the one new runtime dependency), with connection and socket
  timeouts of 10 seconds, well under the job queue's stale-lock time, so a hung server cannot let a
  second worker send the same invitation. Nodemailer 10.x needs
  Node 20 or newer; **pinned** at 10.6.6 (T022, `evidence.md` row 20).
- **Development and CI**: a Mailpit container in the app's own compose files (SMTP on 1025, web and
  HTTP API on 8025); the end-to-end tests read the invitation link through Mailpit's API. Nothing
  leaves the machine. **Pinned** `axllent/mailpit:v1.29.6` by digest (T022, `evidence.md` rows 19–20).
- **Configuration**: `SMTP_URL` and `MAIL_FROM` environment variables (deployment settings, not
  fixed values); `APP_URL` for links. A missing `SMTP_URL` or `APP_URL` stops the app at start, with
  a message.
- **Language**: the inviter's stored language (spec Assumptions).
- **HTML**: every value put into the HTML body (the inviter's name, the organization name) is
  escaped; a test sends a name with `<script>` and checks the HTML (second analysis I23).

### R12. Where reference app #1 lives (owner answer Q3 a)

- **`reference/team-tasks/` in the toolkit repository.** Created from `reference/` (the command
  writes the app folder in the current directory) with
  `node ../packages/cli/src/main.ts new team-tasks --profile web-business` from the template version
  that is current when implementation starts, then built by hand. It keeps its own lockfile,
  vendored packages, CI workflow and `codebase.checks.json`, and is checked by its own
  `codebase verify`. It never imports toolkit source (constitution VI).
- **Toolkit checks**: the toolkit's own lint, duplication and security configuration (005b's toolkit
  verify, when it exists) must ignore `reference/`. If 005b's toolkit files exist when 006 is built,
  006 adds `reference/**` to their ignore lists; otherwise 005b's documents need that line (a
  cross-spec note, plan).

### R13. Size

| Work package | Days |
| --- | --- |
| Package changes R5 items 1–4 and 10 (session start and end with the null token, cookie, Origin check, `readSessionToken`; 401 and the tests it changes; composite unique; redaction; audit organization), with package tests | 1.15 |
| Isolation suite and permission matrix helper (R5 item 5, R9) | 0.6 |
| Web primitives 0.2.0 and the design-system pattern: 401 handling, action `then`, refusal and value texts, password control (R5 items 6–9) | 0.8 |
| Package, design-system and template release, pins | 0.35 |
| Rule 4 handover: the isolation check entry in the template and the app (R9, plan) | 0.3 |
| App #1: generate, module-test configuration with Testcontainers, compose with Mailpit, CI, folder rules (R12) | 0.5 |
| `auth`: users, sessions, passwords, throttle with its lock, 400-day limit, switch, `me` (R1–R4) | 1.25 |
| `organizations` and `members-roles`: event chain, the resolver and its HTTP tests, get, list, member page, change role, remove, leave, last owner; the trigger migration and its proofs (R3, R6, R7) | 1.35 |
| `invitations`: create and resend, list, get, revoke, preview, accept, the send job, conditional updates, its migration (R8) | 1.1 |
| `notifications-email`: `sendEmail`, two-language templates, HTML escaping (R11) | 0.35 |
| Pages and header, both languages, state tests (R10) | 1.7 |
| Isolation cases for every operation, invitation tests, permission matrix, audit test (R9, FR-017) | 0.95 |
| End-to-end flows 1–3 in both languages (FR-022) | 0.6 |
| Evidence, verify on the app, independent review fixes | 0.6 |
| **Total** | **11.6** |

- **Range**: 9.95 to 14.25. **The estimate is over size M (10)**. It grew from 9.35 with the two
  analyses' fixes and the four package features the owner approved on 2026-12-10 (P1, P2, N1, N2).
- **Cuts at the size checkpoint** (owner answers Q5 a and N3 a: one spec; take the cuts if the
  projection at T041 is still over M; each needs the owner's decision and an edit of the spec,
  because each removes something a requirement names):
  1. The organization switcher in the header (the `auth.switch-organization` operation, its tests and
     the accept page's switch stay): about 0.3 day; edits FR-006's "switch" wording and FR-018.
  2. Changing a member's role (removing a member stays): about 0.25 day; edits FR-008's matrix row and
     Story 5.
  With both: about 11.05 days, still over M; the overrun is logged against SC-008 (answer N3 a).
- **Checkpoint result (T041, 2026-12-10)**: about 7.9 days done, about 3.75 left, projection about
  11.65; both cuts taken; projection about 11.1, overrun about 1.1 days (`work-log.md`).

## 4. Owner answers

**First round, 2026-12-10** (all a): D3 sessions in the app's own database; Q2 own session code on
Node's standard library; Q3 `reference/team-tasks/`; Q4 the two releases with the six features
(R5 items 1–6); Q5 one spec with the size checkpoint and two named cuts; Q6 implementation waits
until 004b is Done; FR-003 (answer 7a) sign-up may reveal that an email has an account, sign-in stays
neutral, the limit is recorded; apply every fix of the first analysis (answer 8a).

**Second round, 2026-12-10** (all a), after the second analysis:
- **P1** password fields: a `password` control in the design-system form pattern and web-primitives
  form pages (R5 item 7).
- **P2** accept page: detail actions gain `then`; the header switches to an organization the person
  opens; preview says whether the signed-in person has the invited email (R5 item 8, R8).
- **N1** audit organization: `auditOrganization` for sign-up and acceptance (R5 item 10).
- **N2** Arabic texts: per-page refusal texts and fixed-value texts (R5 item 9).
- **N3** size: one spec; take the cuts at the checkpoint if still over M; log the overrun.
- **Exception to roadmap FR-007**: implementation starts before 004b is Done (004b's only open item
  is its owner hours task).

## Sources (web, checked 2026-12-10)

- Lucia's deprecation and the move to a guide: [lucia-auth.com, migrate](https://lucia-auth.com/lucia-v3/migrate), [github.com/lucia-auth/lucia](https://github.com/lucia-auth/lucia).
- Better Auth: [organization plugin, v1.6 docs](https://better-auth.com/docs/1.6/plugins/organization), [Drizzle adapter](https://better-auth.com/docs/adapters/drizzle).
- Node `crypto.argon2` (24.7.0, experimental): [Node.js 24.8.0 crypto docs](https://r2.nodejs.org/docs/v24.8.0/api/crypto.json).
- OWASP password storage: [Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- Mailpit: [Docker Hub](https://hub.docker.com/r/axllent/mailpit), [GitHub](https://github.com/axllent/mailpit).
- Nodemailer: [npm](https://npmjs.com/nodemailer), [10.0.0 release notes](https://newreleases.io/project/npm/nodemailer/release/10.0.0).
