# @joistkit/primitives

The server-side composition primitives of Joistkit (spec 004): `defineApp`, `defineModule`,
`defineEntity`, `defineOperation`, `can`, `defineEvent`, `on`, `defineJob`, and the `joist-gen`
generator. The contracts are in `specs/004-composition-primitives/contracts/`.

## 0.3.0 (spec 006, `specs/006-ref-app-identity-tenancy/contracts/package-changes.md`)

- **Sessions from operations**: `defineOperation({ session: 'start' | 'end' })` (commands only). A
  start operation returns `sessionToken: string | null`; a string becomes the `session` cookie
  (HttpOnly, SameSite=Lax, Path=/, Max-Age 400 days, Secure on https) and is left out of the body
  and the API description; null answers 401. `createServer({ publicUrl })` is required with a
  session operation; it sets the origin that state-changing requests carrying the cookie must come
  from. `readSessionToken(req)` reads the cookie; `Actor.sessionId` names the caller's session.
- **Outcome `unauthenticated` (401)**: a signed-out caller of a non-public operation gets 401;
  a signed-in caller without the permission still gets 403 `forbidden`.
- **Audit options**: `defineOperation({ redact: ['password'] })` stores those input fields as
  "[redacted]" in the audit entry and never uses a redacted `id` as its subject;
  `auditOrganization: (output) => id` records that organization instead of the caller's.
- **Composite unique constraints**: `defineEntity({ unique: [['organizationId', 'userId']] })`,
  named `<table>_<column>_<column>_unique`.
- **`@joistkit/primitives/testing`**: `isolationSuite(app, { db, seed, cases })` and
  `permissionMatrix(app, { db, seed, roles, expected, inputs })`, for apps' tests only.
