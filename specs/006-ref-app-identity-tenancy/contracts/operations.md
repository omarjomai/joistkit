# Contract: the operations of reference app #1 (006)

Every operation is a `defineOperation` in `server/operations/<name>.ts` of its module, served by the
generated router (004's convention: queries `GET /api/<module>/<operation>` with the input in the
query string, commands `POST` with a JSON body). Errors use 004's body
`{ error: { code, message, … } }` with the codes `validation`, `forbidden`, `not_found`, `conflict`,
`unavailable`, `internal`, plus `unauthenticated` (HTTP 401, package change item 2). A refusal is told
apart by its code and its message; there is no reason field.

**Audit** (FR-017): the modules `auth`, `organizations`, `members-roles` and `invitations` set
`auditCommands: true`, so every command writes one entry per successful call (004's executor).
`auth.sign-up` and `auth.sign-in` redact `password`; `invitations.accept` redacts `id` (the secret).
The entry's organization is the caller's at call time, except `auth.sign-up` and
`invitations.accept`, which record the new or joined organization (`auditOrganization`, package
change 10). Its subject is the output's `id`, else the input's: commands without a record
(`auth.sign-out`, `auth.switch-organization`) have none.

| Operation | Kind | Policy | Input | Output | Refusals |
| --- | --- | --- | --- | --- | --- |
| `auth.sign-up` | command, session start | public | `name`, `email`, `password`, `language`, `organizationName?` | `id` (user), `organizationId` (or null); `sessionToken` goes to the cookie | `validation`; `conflict` "An account with this email already exists." (owner answer 7a: this reveals the account; a concurrent sign-up race gives `conflict` with the primitives' generic message) |
| `auth.sign-in` | command, session start | public | `email`, `password` | `id` (user, or null); `sessionToken` (or null) goes to the cookie | 401 `unauthenticated` "The sign-in was not accepted." when the token is null: wrong email or password, or throttled (FR-004). The call commits: it keeps the failure row and its audit entry (research R2) |
| `auth.sign-out` | command, session end | signedIn | none | none | `unauthenticated` |
| `auth.me` | query | public | none | `user: { id, name, email, language } \| null` | none |
| `auth.switch-organization` | command | signedIn | `organizationId` | none | `unauthenticated` |
| `organizations.get` | query | signedIn | `id` | `{ id, name, slug }` | `unauthenticated`; `not_found` unless `id` is the organization the caller acts in. Not a permission policy: 004 refuses a module that uses another module's permission |
| `members-roles.mine` | query | signedIn | none | `organizations: [{ id, name, role }]`, `activeOrganizationId \| null`, `permissions: string[]` | `unauthenticated` |
| `members-roles.list` | query | `members-roles.view` | `limit?` (1–100, default 20), `offset?` | `members: [{ id (user), name, email, role, joinedAt }]`, `total` | `unauthenticated`, `forbidden` |
| `members-roles.get` | query | `members-roles.view` | `id` (user) | `{ id, name, email, role, joinedAt }` | `unauthenticated`, `forbidden`, `not_found` (not in this organization) |
| `members-roles.remove` | command | `members-roles.manage` | `userId` | `id` (the member's user id) | `unauthenticated`, `forbidden`, `not_found`, `conflict` (last owner) |
| `members-roles.leave` | command | `members-roles.view` | none | `id` (the caller's user id) | `unauthenticated`, `forbidden`, `conflict` (last owner) |
| `invitations.create` | command | `invitations.manage` | `email`, `role` | `id` | `unauthenticated`, `forbidden`, `validation`, `conflict` "This person is already a member." (a concurrent invitation of the same address ends in the unique constraint: `conflict` with the primitives' generic message) |
| `invitations.list` | query | `invitations.manage` | `limit?` (1–100, default 20), `offset?` | `invitations: [{ id, email, role, status, expiresAt, invitedBy }]` (pending and expired), `total` | `unauthenticated`, `forbidden` |
| `invitations.get` | query | `invitations.manage` | `id` | `{ id, email, role, status, expiresAt, invitedBy }` | `unauthenticated`, `forbidden`, `not_found` (not in this organization) |
| `invitations.revoke` | command | `invitations.manage` | `id` | none | `unauthenticated`, `forbidden`, `not_found`, `conflict` "This invitation is no longer pending." |
| `invitations.preview` | query | public | `id` (the secret) | `{ organizationName, inviterName, email, role, state, signedInAsInvitee }`, `state` one of `pending`, `expired`, `revoked`, `accepted`; `signedInAsInvitee` true or false when the caller is signed in, null when not | `not_found` (unknown secret) |
| `invitations.accept` | command | signedIn | `id` (the secret) | `{ id (invitation), organizationId }` | `unauthenticated`; `not_found`; `conflict` "This invitation has expired.", "This invitation was revoked.", "This invitation was accepted by someone else." or "This invitation is for another email address. Sign in with that address." |
| `system.health` | query | public | none | as in the template | none |

18 operations: 5 `auth`, 1 `organizations`, 5 `members-roles`, 6 `invitations`, 1 `system`.
`members-roles.change-role` was cut at the size checkpoint (T041, 2026-12-10): a member keeps the
role their invitation gave.

**Rules**
- `organizationId` in an input never selects the organization a command acts in; only the session
  does (FR-006). `auth.switch-organization` is the one exception and grants nothing by itself
  (research R3).
- A record of another organization is `not_found`, never `forbidden`, so its existence is not
  revealed.
- Session tokens and invitation secrets never appear in a response body, a log line, a job payload or
  an audit row (research R1, R8). The invitation secret does travel in URLs: the emailed link and the
  preview request (research R8, recorded limit).
- Apps throw only `NotFound`, `Conflict` and `Unavailable` (the classes the primitives export); the
  executor and router raise `validation`, `forbidden` and `unauthenticated`.
- "A refused call changes nothing" (FR-008) applies to every policy refusal and every thrown
  outcome. `auth.sign-in` is public, so it is never refused by its policy; a failed sign-in is a
  completed call whose outcome is "not signed in" (401), and it records the attempt (research R2).

**Permissions** (role map, `members-roles` configuration): owner has `members-roles.view`,
`members-roles.manage`, `invitations.manage`; member has `members-roles.view`.
