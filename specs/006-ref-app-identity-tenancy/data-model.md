# Data Model: 006

All tables are defined with `defineEntity` in the owning module's `server/schema.ts`; `id` (uuid) and,
for tenant entities, `organization_id` (text, indexed, no foreign key) are added by the primitive.
Emails are stored normalized (trimmed, lower case). Secrets and password hashes are `sensitive`
(never in output, redacted in audit). Times are `timestamptz`. Six tables; two hand-written
migrations add the constraint triggers of the last section.

## `auth_user` (module `auth`, not tenant)

| Column | Rule |
| --- | --- |
| `email` | text, not null, **unique** |
| `name` | text, not null, 1–100 characters |
| `language` | text, not null, `ar` or `en` |
| `password_hash` | text, not null, sensitive; `scrypt$N$r$p$salt$hash` (research R2) |
| `created_at` | not null, default now |

## `auth_session` (module `auth`, not tenant)

| Column | Rule |
| --- | --- |
| `token_hash` | text, not null, **unique**, sensitive; SHA-256 of the cookie token |
| `user_id` | uuid, not null, **references `auth_user`** (on delete cascade) |
| `acting_organization_id` | uuid, null (key `actingOrganizationId`; `organizationId` is reserved by `defineEntity`); the organization the session acts in. Not a reference: `auth` must not depend on `organizations`, and the value grants nothing by itself, because the resolver checks the membership on every request and clears a value with no membership (research R3). |
| `expires_at` | not null; creation + 30 days, moved to now + 30 days when under 15 days remain |
| `created_at` | not null; the session is refused 400 days after it (research R1) |

## `auth_failed_sign_in` (module `auth`, not tenant)

| Column | Rule |
| --- | --- |
| `email` | text, not null (normalized; may have no account) |
| `failed_at` | not null, default now |

One row per failed password check; written by `auth.sign-in` in a call that commits, under a
per-email transaction lock (research R2). No index: rows older than one day are deleted at sign-in,
so the table stays small.

## `organizations_organization` (module `organizations`, not tenant)

| Column | Rule |
| --- | --- |
| `name` | text, not null, 1–100 characters |
| `slug` | text, not null, **unique**; from the name (lower case, Latin letters and digits joined by `-`; `org` when the name has none), with `-` and 4 random characters when taken |
| `created_at` | not null |

## `members_roles_membership` (module `members-roles`, **tenant**)

| Column | Rule |
| --- | --- |
| `organization_id` | added by the primitive (text); its organization exists: trigger, below |
| `user_id` | uuid, not null, **references `auth_user`** |
| `role` | text, not null, `owner` or `member` |
| `joined_at` | not null |

**Unique** (`organization_id`, `user_id`) through `defineEntity`'s new `unique` option (research R5
item 3).

**Invariant** (FR-007): every organization has at least one `owner` row. The operations refuse
first, under a row lock on the organization's owner rows (`SELECT … FOR UPDATE` through `ctx.db`,
filtered by the caller's organization, research R7); the database refuses at commit (trigger,
below).

## `invitations_invitation` (module `invitations`, **tenant**)

| Column | Rule |
| --- | --- |
| `organization_id` | added by the primitive (text); its organization exists: trigger, below |
| `email` | text, not null, normalized |
| `role` | text, not null, `owner` or `member` |
| `status` | text, not null: `pending`, `accepted`, `revoked` |
| `pending` | boolean, null; `true` while `status` is `pending`, null otherwise |
| `token_hash` | text, null, **unique**, sensitive; null from creation (or resend) until the send job stores the new secret's hash (research R8) |
| `expires_at` | not null; creation or resend + 7 days |
| `invited_by` | uuid, not null, **references `auth_user`** |
| `accepted_by` | uuid, null, **references `auth_user`** |
| `created_at`, `updated_at` | not null |

**Unique** (`organization_id`, `email`, `pending`): one pending invitation per organization and
address (nulls are distinct in PostgreSQL). A CHECK in the `invitations` migration ties `pending` to
`status` (below).

### Invitation states

```text
pending ──accept──► accepted
   │  └──revoke──► revoked
   └──invite again (resend)──► pending (token_hash null, new expiry, the job sends a new secret)
expired = pending and now ≥ expires_at (derived; refused on use)
```

A refused transition changes nothing. `accepted` by the same user again returns the same result.

## Constraint triggers (hand-written migrations, research R7)

Made with `drizzle-kit generate --custom`; deferred, so they are checked at commit, after the event
chain of the same transaction. A violation raises SQLSTATE `23514`.

| Migration (module) | Trigger on | Checks |
| --- | --- | --- |
| `members-roles` | insert, or update of `organization_id`, on `members_roles_membership` | the row's organization exists in `organizations_organization` (`id::text`) |
| `members-roles` | update or delete on `members_roles_membership` | the old row's organization, if it still exists, has an `owner` row; it first locks that organization's membership rows (`FOR UPDATE`) |
| `members-roles` | insert on `organizations_organization` | the new organization has an `owner` row |
| `invitations` | insert, or update of `organization_id`, on `invitations_invitation` | the row's organization exists |
| `invitations` | CHECK on `invitations_invitation` (not a trigger) | `(status = 'pending' AND pending IS TRUE) OR (status <> 'pending' AND pending IS NULL)` |

The `members-roles` trigger on `organizations_organization` belongs to `members-roles` (it depends on
`organizations`) and moves with it in spec 009. These are the only database objects not declared
through `defineEntity`. 005b's rule 11 check
compares declared items only, so it neither needs nor reads them; the module tests prove them
(`apps/api/src/members-roles/tests/invariants.db.test.ts` and
`apps/api/src/invitations/tests/invariants.db.test.ts`).

## Actor (spec 004's, filled by the resolver)

| Field | Value |
| --- | --- |
| `userId` | the session's user, or null when signed out |
| `organizationId` | the session's organization when the user has a membership there (research R3), or null |
| `permissions` | the role's permissions from the role map; none when no organization (also for the request in which a removed member's organization is cleared, research R3) |
| `sessionId` | the session's id, or null (new in 0.3.0) |

## Role map (app root `roles.ts`, passed to `members-roles`'s `createActorResolver({ roles, db })` in `main.ts`)

| Role | Permissions in 006 |
| --- | --- |
| owner | `members-roles.view`, `members-roles.manage`, `invitations.manage` |
| member | `members-roles.view` |

Spec 007 adds its permissions to both roles.

## Events

| Event | Payload | Handled by |
| --- | --- | --- |
| `auth.signed-up` | `userId`, `organizationId` (chosen by sign-up, so it can answer with it), `organizationName` (only emitted when a name is given) | `organizations`: create the organization with that id, emit `organizations.created` |
| `organizations.created` | `organizationId`, `ownerUserId` | `members-roles`: create the owner membership |
| `invitations.created` | `organizationId`, `email` | `members-roles`: throw `Conflict` ("already a member") when that email's user belongs to the organization |
| `invitations.accepted` | `organizationId`, `userId`, `role` | `members-roles`: create the membership, or keep the existing one |

## Job

| Job | Payload | Attempts | Does |
| --- | --- | --- | --- |
| `invitations.send` (module `invitations`) | `invitationId` only | 5 | if the invitation is still pending: make a secret, store its hash, send the email through `notifications-email`'s `sendEmail` (research R8) |
