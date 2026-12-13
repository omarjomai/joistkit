# Contract: the isolation suite and the permission matrix (FR-014, FR-015)

From `@codebase/primitives/testing`. Run with Vitest against a Testcontainers PostgreSQL database
that the test file starts and migrates.

## `isolationSuite(app, options)`

| Option | Meaning |
| --- | --- |
| `db` | the migrated test database |
| `seed(db)` | makes organizations A and B, an owner and a member in each, and records in every tenant table of A; returns `{ a, b }` with their ids and an actor per person, and `protect`: queries for A's rows in tables that are not tenant tables (A's organization row, A's people's user rows) |
| `cases` | one entry per operation name of the app: `(ids) => input` (called as B's owner, then as B's member, with A's identifiers), or `{ exempt: '<reason>' }` |

**Checks, per case and per caller**:
1. The call is refused (any error outcome: for example `leave` as B's only owner is `conflict`), or
   it succeeds and its output contains none of A's record ids or emails.
2. After the call, the rows of A in every tenant table, and the rows `protect` names, are
   byte-for-byte the rows before it.

**Completeness**: the suite reads the operation names from the assembled app. A name with no entry
fails with "operation <name> has no isolation case"; an entry for a name that does not exist fails
too. Exemptions are listed in the test output with their reasons.

**Cases app #1 needs beyond the plain ones**:
- `auth.switch-organization` to A's id by B's owner: the call itself changes no A row. That the
  next request still sees no A data is proved through HTTP with the real resolver
  (`apps/api/test/actor.db.test.ts`), because the suite calls operations with the seed's fixed
  actors.
- `invitations.preview` and `invitations.accept` take the invitation's secret, which B cannot know.
  Their cases pass A's invitation **id** in place of the secret, then a random value: both are
  `not_found`. What preview shows to the holder of a valid secret is by design (research R8).
- Exempt, with reasons: `auth.sign-up`, `auth.sign-in`, `auth.me`, `auth.sign-out` (no
  organization data), `system.health`.

## `permissionMatrix(app, options)`

| Option | Meaning |
| --- | --- |
| `db`, `seed` | as above |
| `roles` | `{ owner: actor, member: actor, signedOut: anonymousActor }` from the seed |
| `expected` | a table: operation name → the roles allowed |
| `inputs` | `(ids) => input` per operation, with the caller's own organization's ids |

**Checks**: each operation is called as each role. An allowed call does not fail with
`unauthenticated` or `forbidden`; a refused call fails with exactly that outcome (`unauthenticated`
for `signedOut`, `forbidden` for a signed-in role) and changes no row. An operation missing from
`expected` fails the matrix. Public operations are allowed for every role. App #1's `inputs` for
`auth.sign-in` are the seeded owner's real credentials (the seed sets a generated test password), so
the allowed call signs in; a failed sign-in (401 with its records, research R2) is tested in
`auth/tests/auth.db.test.ts`, not in the matrix.

## Use in app #1 and in the template (rule 4's isolation part)

- App #1: `apps/api/test/isolation.db.test.ts` and `apps/api/test/permissions.db.test.ts`; 007 adds its
  cases to the same files.
- Rule 4 handover: the suite is rule 4's "per-module integration test template". 005b lists it as
  rule 4's part `isolation test`, not built, spec 006 (`notBuilt` entry
  `{ "rule": "4", "part": "isolation test", "spec": "006" }`, with `ruleInfo.4.part` "static
  guard", in 005b's template release and in the toolkit's list). 006 always adds a check entry
  `isolation` that names rule 4, in the template and in app #1: it runs the app's isolation and
  permission tests on Testcontainers (tool: docker; the template gets a starter
  `apps/api/test/isolation.db.test.ts` where `system.health` is exempt). The other part of rule 4 is
  merged by whichever spec lands second (plan, "Rule 4 handover").
