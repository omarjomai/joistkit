# Quickstart: checking 006

**Prerequisites**: the environments of 003 to 005 (Windows for unit tests; WSL with Docker for
Testcontainers, compose and Playwright). Reference app #1 in `reference/team-tasks/` (research R12).
No key, account or network service is needed.

## 1. Package tests (toolkit)

```powershell
pnpm test
```

**Expected**: the new unit tests of `@codebase/primitives` 0.3.0, `@codebase/web-primitives` 0.2.0
and the design-system patterns pass (`contracts/package-changes.md`: session cookie and the
null-token 401, Origin check on every method but GET, 401 for signed-out callers, multi-column
unique, redaction and audit organization, signed-out pages, action `then`, page texts, the password
control), and the tests that changed from 403 to 401 pass.

In WSL, the package's Testcontainers tests (`vitest.e2e.config.ts`) also pass: the duplicate pair of
a multi-column unique constraint is a `conflict`, and the isolation suite and permission matrix work
on their toy app.

## 2. App module tests (WSL, Testcontainers)

```bash
cd reference/team-tasks && pnpm install --frozen-lockfile && pnpm test && pnpm exec vitest run --config vitest.db.config.ts
```

**Expected**:
- the isolation suite covers all 18 operations (cases or exemptions with reasons) and passes;
- the permission matrix passes;
- the actor tests pass through HTTP (renewal, the 400-day limit, switching, a removed member);
- the invitation group passes (expired, revoked, accepted, double acceptance, wrong email, member
  cannot invite or revoke, retries, no secret in a job payload or an audit row);
- the auth tests pass (password limits, the same work for an unknown email, a throttle that survives
  the failed call and parallel attempts, sign-out, no password in any audit row);
- the audit test passes (one entry per successful command, the right organization);
- the invariant tests pass (the database refuses the last owner's removal, an organization without
  an owner, a membership or invitation of an unknown organization, and a pending flag that does not
  match the state, at commit).

## 3. Flows 1–3 end to end (WSL)

```bash
cd reference/team-tasks && node scripts/checks.mjs
```

**Expected**: the app's full CI passes, including the `module-tests` and `isolation` (rule 4)
entries and the end-to-end step: sign up and create an organization, invite by email (the email is
read from Mailpit within 30 seconds), accept as a new person; once in Arabic and once in English
(SC-001, SC-004, SC-005).

## 4. Screen states

Part of `pnpm test` in the app: every page of `contracts/screens.md`, every applicable state, both
languages, with the pages' refusal and value texts (SC-006).

## 5. Verify on the app

```bash
cd reference/team-tasks && node ~/codebase-kit/packages/cli/src/main.ts verify
```

**Expected**: 0 failed checks, 0 high-severity findings (SC-007). Rule 4 shows its isolation part
checked (plan, "Rule 4 handover"); rules whose checks are not built yet are listed as such.
