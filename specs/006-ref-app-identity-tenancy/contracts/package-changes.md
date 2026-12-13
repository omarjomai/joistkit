# Contract: changes to `@codebase/primitives` 0.3.0, `@codebase/web-primitives` 0.2.0 and the design-system patterns

Approved by the owner: items 1–6 (answer Q4 a) and items 7–10 (answers P1, P2, N2 and N1 a, after
the second analysis), all on 2026-12-10. Each is backward compatible: an app that uses none of them
behaves as before, except item 2 (a signed-out caller of a non-public operation gets 401 instead of
403).

## `@codebase/primitives` 0.3.0

| # | Change | Rules |
| --- | --- | --- |
| 1 | `defineOperation({ …, session?: 'start' \| 'end' })` | Commands only. `'start'`: the output schema must have `sessionToken: string \| null`, else assembly fails. A string: the router sets cookie `session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` 400 days, `Secure` when `publicUrl` is https) and removes the field from the JSON body; the generated API description omits it. Null: the transaction has committed; the router answers 401 `unauthenticated` "The sign-in was not accepted." and sets no cookie. `'end'`: the router clears the cookie after success. |
| 1b | `Actor.sessionId: string \| null`; `readSessionToken(req)` | `sessionId` is set by the app's resolver; `anonymousActor` and `testActor()` have null unless given; jobs store null. `readSessionToken(req)` returns the `session` cookie's value or null. |
| 1c | `createServer(app, { …, publicUrl })` | The origin for the Origin check and the `Secure` flag. A request whose method is not GET (POST, PUT, PATCH, DELETE) that carries the `session` cookie with a missing or different `Origin` is `forbidden` "Cross-site request refused". A command declared with method GET fails assembly. `createServer` refuses to start when the app has a `session` operation and no `publicUrl` (not an assembly check: the generator assembles without server options). |
| 2 | Outcome `unauthenticated` (HTTP 401) | When `actor.userId` is null and the policy is not `publicAccess`. 403 `forbidden` stays for a signed-in caller without the permission. The error code list (and so the generated clients) gains `unauthenticated`. |
| 3 | `defineEntity({ …, unique?: readonly (readonly string[])[] })` | Each list becomes a unique constraint named `<table>_<col>_<col>_unique` over those columns, in order; unknown column names fail at definition. |
| 4 | `defineOperation({ …, redact?: readonly string[] })` | Named top-level input fields are stored as `"[redacted]"` in the audit entry, in addition to the entities' sensitive fields. A redacted field is never used as the entry's `subject_id`. A package test asserts that no audit row of a test app holds the test password or secret. |
| 5 | `@codebase/primitives/testing`: `isolationSuite`, `permissionMatrix` | See `isolation-suite.md`. A separate entry point (`./testing` in `package.json` exports); apps import it only from tests. |
| 10 | `defineOperation({ …, auditOrganization?: (output) => string \| null })` | When given, the audit entry records the returned organization instead of the caller's. The function gets the parsed output; it runs only when the entry is written. |

## `@codebase/web-primitives` 0.2.0 and `@codebase/ds-patterns`

| # | Change | Rules |
| --- | --- | --- |
| 6 | `PagesProvider` prop `onUnauthenticated(path)` | Called when a list or detail page's load, or a detail page's action, returns 401; the page renders nothing meanwhile. A form page's submit that returns 401 shows its refusal text (item 9) or the server's message at form level, like other 4xx, and does not call it. 403 stays the no-permission state. Without the prop, a 401 shows the error state (0.1.0 behaviour). |
| 7 | Form control `password` | In `@codebase/ds-patterns`' form pattern and web-primitives form pages, for string fields: `<input type="password">` with `autocomplete="current-password"`, or `"new-password"` with `newPassword: true` on the field. The page clears the value after a submit. |
| 8 | Detail action `then?: (output) => string` | After a successful action, the page goes to the returned path instead of reloading the record. |
| 9 | Page texts: `refusals?` and `values?` | Form pages and detail actions take `refusals?: { unauthenticated?, not_found?, conflict?: Text }`, shown instead of the server's message for that code. List columns and detail fields take `values?: { [value: string]: Text }`, shown instead of the raw value. Unknown values still show raw. |

## Tests that change

Tests that expect 403 for a signed-out caller change to 401 (item 2): the GET with a null actor in
`packages/primitives/tests/db/operations.e2e.test.ts`; the status table in
`packages/primitives/tests/unit/errors.test.ts`; the generated fixture
`packages/primitives/tests/fixture/web/generated/` and the template's `apps/web/src/generated/`
(the error code list). `packages/primitives/tests/unit/router.test.ts` keeps 403: its default caller
is `testActor()`, a signed-in user. Tests of a signed-in caller without the permission keep 403. The
design-system pattern's form tests gain the password control. This follows the approved changes; no
test is weakened.

New package tests live where the test configurations look: `packages/primitives/tests/unit/` and
`tests/misuse/` (root `vitest.config.ts`), `packages/primitives/tests/db/*.e2e.test.ts`
(Testcontainers, `vitest.e2e.config.ts`, WSL), `packages/web-primitives/tests/unit/`,
`packages/design-system/patterns/tests/`.

## Release

- The three packages vendored by one template release, which takes the next template version number
  (005b may take one first), in the order the release scripts require (`template.json` names the
  new versions; `pnpm ds:release`; `pnpm primitives:release`; `pnpm template:lock`).
  `template-versions.test.ts` pins the new versions.
- Spec 004's and 004b's documents are not edited; the new outcome and options are recorded here and
  in the packages' READMEs.
