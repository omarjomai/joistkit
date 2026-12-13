# Feature Specification: Reference App #1, Identity and Tenancy

**Feature Branch**: `006-ref-app-identity-tenancy`

**Created**: 2026-12-10

**Status**: Planned (specified 2026-12-10); implementation started on 2026-12-10 before 004b is
Done, by owner exception to roadmap FR-007. Decision D3 (how sign-in works) is decided: sessions in
the app's own database. Every owner question is answered (Clarifications).

**Input**: Roadmap 001, Phase 1, catalog entry 006 (ref-app-identity-tenancy): "Build the identity
and tenancy part of reference app #1 (team task manager): sign-up, organizations, owner/member
roles, email invitations. See roadmap 001, spec 006."

**Sources**:
- Roadmap `specs/001-v1-roadmap/spec.md`: Phase 1, catalog entry 006, gate G1, Decision Register
  D3 (owning spec 006, decide before planning of 006).
- `Codebase v1 Spec.md`, section "Reference app #1: team task manager": entities, permissions,
  core flows 1–3, required tests.
- Spec 004 (`specs/004-composition-primitives/`): the actor (user, organization, permissions) is
  provider-neutral and "006 supplies the real resolver"; the per-endpoint isolation test template
  is 006's (rule 4, gate G1).
- Spec 004b (`specs/004b-web-primitives/`): page primitives and screen states; route guards based on
  sign-in are 006's.
- Spec 005b (`specs/005b-rule-checks-toolkit-verify/`): it splits rule 4 into a static guard (005b)
  and the isolation test, listed as not built until spec 006 (owner answer 9a on 005b).
- `.specify/memory/constitution.md` v1.3.1: Principles II, III, IV (non-negotiable), V, VIII.

## Clarifications

### Session 2026-12-10

- Q: D3, how does sign-in work? → A: sessions in the app's own database, with the app's own session
  code on Node's standard library (following the Lucia guide); answers D3 a and Q2 a.
- Q: Where does reference app #1 live? → A: `reference/team-tasks/` in the toolkit repository (Q3 a).
- Q: May 006 change spec 004's and 004b's packages? → A: yes, the six features of research R5,
  released as `@codebase/primitives` 0.3.0 and `@codebase/web-primitives` 0.2.0 (Q4 a).
- Q: One spec or a split? → A: one spec with a size checkpoint and two named cuts (Q5 a).
- Q: Start before 004b is Done? → A: no; implementation waits until 004b is Done (Q6 a).
- Q: Can sign-up hide that an email has an account? → A: no, not without email verification (out
  of scope). Sign-up says that the email already has an account; sign-in stays neutral; the limit is
  recorded (answer 7a; FR-003).
- Q: Apply the first analysis's fixes? → A: yes, all (answer 8a).
- Q: Password fields? → A: a masked password control in the form pages (P1 a).
- Q: How does the accept page take the person into the organization? → A: page actions may lead to
  another page after success; the header switches to an organization the person opens (P2 a).
- Q: Which organization does the audit entry of a sign-up or an acceptance record? → A: the new or
  joined one (N1 a).
- Q: Refusal messages and fixed values in Arabic? → A: each page gives its own texts in both
  languages (N2 a).
- Q: The size is over M. → A: one spec; take the two named cuts at the checkpoint if still over;
  log the overrun (N3 a).
- Q: Start before 004b is Done? → A: yes, by owner exception (004b's only open item is its owner
  hours task).

## Dependency Status

006 depends on 004b (roadmap). 004b is In progress; under FR-007, implementation of 006 waits until
004b is Done, unless the owner records an exception; the owner recorded one on 2026-12-10. 006 does not depend on 005 or 005b: the app is
checked by whatever `codebase verify` exists when it is built, and gate G1 needs both. The rule 4
handover works whichever of 005b and 006 lands first (plan, "Rule 4 handover").

This spec owns decision D3 (roadmap Decision Register).

## User Scenarios & Testing *(mandatory)*

The users are the people of a small team that uses the team task manager: an **owner**, who signs
up, creates the organization and manages its people, and a **member**, who joins by invitation.
The project owner builds this app by hand with the Codebase primitives; spec 009 later extracts
its `auth`, `organizations`, `members-roles`, `invitations` and `notifications-email` parts as
modules, so the code is organized along those lines from the start.

### User Story 1 - Sign up and create an organization (Priority: P1)

A person with no account signs up with their name, email address, password and language, and names
their organization. They become its owner and land in it, signed in. Later they sign out and sign
in again.

**Why this priority**: Core flow 1; every other story needs a signed-in person in an organization.

**Independent Test**: In a fresh app, sign up, see the organization's start page as its owner,
sign out, sign in again with the same email and password.

**Acceptance Scenarios**:

1. **Given** no account for an email, **When** a person signs up with a name, that email, a valid
   password, a language and an organization name, **Then** an account, an organization and an
   owner membership exist, and the person is signed in to that organization.
2. **Given** an account for an email, **When** someone signs up again with that email, **Then**
   sign-up is refused with a message that says the email already has an account, and nothing is
   created (a recorded limit, FR-003).
3. **Given** a signed-in person, **When** they sign out, **Then** every later request of that
   browser is treated as signed out, and the old session cannot be reused.
4. **Given** a wrong password or an unknown email, **When** someone signs in, **Then** sign-in fails
   with the same message in both cases.

---

### User Story 2 - The owner invites people by email (Priority: P1)

The owner enters an email address and a role (owner or member). The person receives an email in
the inviter's language with a link to join. The owner sees pending invitations and can revoke one.

**Why this priority**: Core flow 2; gate G1 requires it.

**Independent Test**: As an owner, invite an address; the email arrives with a working link; the
invitation is listed as pending; revoke it, and the link no longer works.

**Acceptance Scenarios**:

1. **Given** a signed-in owner, **When** they invite an email address with a role, **Then** a
   pending invitation exists, and one email with a join link is sent to that address.
2. **Given** a pending invitation, **When** the owner revokes it, **Then** its link is refused.
3. **Given** a member (not an owner), **When** they try to invite or revoke, **Then** the request is
   refused as not permitted, and nothing changes.
4. **Given** a pending invitation for an address, **When** the owner invites the same address
   again, **Then** no second pending invitation is created; the existing one is sent again with a
   new link and a new expiry, and its old link stops working.

---

### User Story 3 - Accept an invitation (Priority: P1)

The invited person opens the link. If they have no account they sign up (no organization name
asked); if they have one, they sign in. They then join the organization with the invited role.

**Why this priority**: Core flow 3; gate G1's invitation tests.

**Independent Test**: Open a fresh invitation link as a new person, sign up, and land in the
organization as a member. Open an expired, a revoked and an accepted link: each is refused with a
clear message.

**Acceptance Scenarios**:

1. **Given** a pending, unexpired invitation, **When** the person signed in with the invited email
   accepts it, **Then** they become a member of that organization with the invited role, and the
   invitation is accepted.
2. **Given** an accepted invitation, **When** the same person accepts it again, **Then** the result
   is the same membership, with no error and no second membership (idempotent).
3. **Given** an expired, revoked, or accepted-by-someone-else invitation, **When** anyone tries to
   accept it, **Then** it is refused, and nothing changes.
4. **Given** a person signed in with a different email from the invited one, **When** they try to
   accept, **Then** it is refused, and the message tells them to sign in with the invited email.

---

### User Story 4 - No one sees or changes another organization's data (Priority: P1)

For every endpoint the app exposes, a member of one organization cannot read or change data of
another organization, and the permission matrix holds: a member cannot manage members, invite or
revoke.

**Why this priority**: Constitution Principle IV (non-negotiable) and gate G1 ("cross-organization
isolation on every endpoint"). The suite is rule 4's isolation part, which 005b lists as not built
until this spec.

**Independent Test**: Run the isolation test suite: every endpoint is called by a member of
organization B with references to organization A's records; each is refused or sees nothing, and
A's data is unchanged. Add a new endpoint without an isolation case: the suite fails.

**Acceptance Scenarios**:

1. **Given** two organizations with data, **When** a member of B calls any endpoint with A's
   record identifiers, **Then** the call is refused or returns no data of A, and A's data is
   unchanged.
2. **Given** an endpoint with no isolation case, **When** the suite runs, **Then** it fails, naming
   the endpoint.
3. **Given** a member, **When** they call any owner-only action, **Then** it is refused as not
   permitted.

---

### User Story 5 - Manage members and switch organizations (Priority: P2)

Everyone in an organization sees its member list. The owner removes a member. A person who belongs
to several organizations switches between them by opening one. (Size checkpoint, 2026-12-10: cut 1
removed the organization switcher from the header and cut 2 removed changing a member's role; a role
is the one the invitation gave.)

**Why this priority**: Completes the permission matrix row "manage organization and members"; 007
needs the member list to assign tasks.

**Independent Test**: As an owner, remove a member; the removed person loses access at once. Try to
remove the last owner, or let the last owner leave: refused.

**Acceptance Scenarios**:

1. **Given** an owner, **When** they remove a member, **Then** the removal holds from that member's
   next request.
2. **Given** an organization with one owner, **When** anyone tries to remove that owner, or the owner
   tries to leave, **Then** it is refused: an organization always has an owner.
3. **Given** a person in two organizations, **When** they open the other one, **Then** every later
   request acts in it only.

---

### User Story 6 - Screens in Arabic and English (Priority: P2)

Every screen of this spec works in Arabic (right to left) and English, and shows its loading,
empty, error and no-permission states where they can occur.

**Why this priority**: Constitution Principle V and gate G1's screen-state test group.

**Independent Test**: Switch each screen to Arabic and English and force each of its states; each
renders with translated text and the right direction.

**Acceptance Scenarios**:

1. **Given** any screen of this spec, **When** it is shown in Arabic, **Then** it is laid out right
   to left with Arabic text; in English, left to right with English text.
2. **Given** a screen, **When** each of its possible states occurs, **Then** the state renders; a
   state that cannot occur is recorded as not applicable in the screen list (FR-020).
3. **Given** a signed-out person, **When** they open a page that needs sign-in, **Then** they are
   sent to sign-in and returned to that page afterwards.

### Edge Cases

- **Sign-up race**: two sign-ups with one email at the same moment: exactly one account exists.
- **Invitation to an existing member**: inviting an address that already belongs to the
  organization is refused ("already a member").
- **Invitation email address case**: addresses are compared without letter case, after trimming.
- **Expiry boundary**: an invitation accepted at or after its expiry time is refused (expired).
- **Owner removes themself**: refused when they are the last owner; otherwise allowed, and their
  session leaves the organization.
- **Removed member still signed in**: their next request in that organization is refused as not
  permitted; they keep their account and their other organizations.
- **Email cannot be sent**: the invitation still exists; sending is retried, and the owner sees the
  invitation as pending; the owner may send it again (Story 2, scenario 4).
- **A send attempt fails after the message left** (rare: the save fails after the mail server took
  the message): the retry sends a second email with a new link, and only the newest link works.
- **Repeated failed sign-ins**: they are slowed down for that email (FR-004); the message stays the
  same.
- **Sign-up with a taken email**: refused, saying the email has an account (FR-003, recorded limit).
- **Sign-up with a blank organization name**: the account is created without an organization; the
  person sees that they belong to no organization yet and can be invited.
- **Two owners remove each other at the same moment**: one change holds, the other is refused; the
  organization keeps an owner (FR-007).
- **Organization slug collision**: two organizations with the same name get different slugs.

## Requirements *(mandatory)*

### Functional Requirements

**Accounts and sessions**

- **FR-001**: A person MUST be able to sign up with a name, an email address, a password and a
  language (Arabic or English), together with a new organization name; this creates the account,
  the organization and an owner membership in one step, and signs them in. Sign-up from an
  invitation link asks no organization name (FR-012).
- **FR-002**: Email addresses MUST be unique per account, compared without letter case after
  trimming. Passwords MUST be at least 12 characters and at most 128, and MUST be stored only in a
  slow, salted, one-way form; no response, log or email ever contains a password.
- **FR-003**: Sign-in MUST use email and password. A failed sign-in MUST NOT reveal whether the
  email has an account: the same message, the same response, and the same work (one password hash,
  also for an unknown email). Sign-up with an email that has
  an account is refused and says so: this reveals that the account exists, a recorded limit that
  only email verification at sign-up would close (out of scope; owner answer 7a).
- **FR-004**: After 5 failed sign-ins for one email within 15 minutes, further sign-ins for that
  email MUST be refused for 1 minute after each failure, with the same message. Each failed
  sign-in MUST be recorded even though the sign-in fails.
- **FR-005**: A session MUST expire 30 days after it was created or last renewed, MUST be renewed on
  use when less than 15 days remain, and MUST NOT live more than 400 days after sign-in. Sign-out MUST end the session on the server. A session MUST NOT be readable by page
  scripts, and a state-changing request from another site MUST NOT be able to use it.
- **FR-006**: Every request MUST be served as one actor: signed out, or a person acting in exactly
  one organization they belong to, with that organization's permissions for their role (spec 004's
  actor). A person in several organizations MUST be able to switch the organization they act in,
  by opening it (size cut 1, 2026-12-10: there is no switcher control in the header).

**Organizations, roles, permissions**

- **FR-007**: An organization MUST have a name and a unique slug derived from it. It MUST always
  have at least one owner; the database MUST refuse a change that leaves it without one, as well as
  the operations (constitution IV).
- **FR-008**: The roles are owner and member, with this matrix (from the v1 Spec; projects, tasks
  and the audit view are spec 007's):

  | Action | Owner | Member |
  | --- | --- | --- |
  | View the organization and its member list | Yes | Yes |
  | Remove a member | Yes | No |
  | Invite, list and revoke invitations | Yes | No |
  | Leave the organization | Yes, unless last owner | Yes |

  Changing a member's role is not part of this spec (size cut 2, 2026-12-10): a member keeps the
  role their invitation gave. Every operation MUST declare its permission, and a refused call MUST
  change nothing. A failed
  sign-in is not a refused call (sign-in is open to everyone): it records the attempt (FR-004,
  FR-017) and changes nothing else.

**Invitations and email**

- **FR-009**: An owner MUST be able to invite an email address with a role. The invitation expires
  7 days after it is created or sent again. At most one pending invitation exists per organization
  and address; inviting again sends the existing one again with a new link and a new expiry, and
  the old link stops working. Inviting an existing member is refused.
- **FR-010**: Each invitation, and each sending again, MUST be sent as one email, in the inviter's
  language, holding a link with a secret that cannot be guessed. The secret is made when the email is
  sent; only a one-way form of it is stored, and it never sits in a queued job, a log or an audit
  entry. Sending happens after the invitation is saved and is retried on failure; a failure never
  loses the invitation (the rare second email is an edge case above).
- **FR-011**: An owner MUST be able to list the organization's pending invitations and revoke one.
- **FR-012**: Accepting an invitation MUST require a signed-in person whose email equals the invited
  address; a person with no account signs up from the link first. Accepting creates the membership
  with the invited role and marks the invitation accepted, in one step.
- **FR-013**: Expired, revoked, and accepted invitations MUST be refused with a message that says
  which (the accept page shows it before anyone accepts); accepting an invitation twice by the same
  person MUST return the same membership with no error (idempotent).

**Isolation and tests**

- **FR-014**: Every table that holds organization data MUST be scoped to its organization, and every
  endpoint MUST be covered by a cross-organization test: a member of organization B, using A's
  record identifiers, is refused or sees no data of A, and A's data is unchanged.
- **FR-015**: The cross-organization test MUST be a reusable template: it lists every endpoint of
  the app and fails when an endpoint has no isolation case, so that 007 and the modules of spec 009
  reuse it unchanged. It MUST run as rule 4's isolation check in the app's and the template's check
  lists (plan, "Rule 4 handover").
- **FR-016**: The invitation test group MUST cover: expired, revoked and accepted invitations
  refused; double acceptance idempotent; a member cannot invite or revoke; a wrong-email accept
  refused.
- **FR-017**: Every state-changing operation of this spec MUST write an audit entry (constitution
  IV): who, which organization (for a sign-up and an acceptance, the new or joined one), which
  operation, which record where there is one, when. Sign-in (also when it fails) and sign-out are
  recorded too. No entry holds a password or a secret. Showing the audit log is spec 007's.

**Screens**

- **FR-018**: The app MUST provide these screens: sign up (with an organization, and from an
  invitation), sign in, accept invitation, organization start page (with leave), members (list; a
  member's page with remove),
  invitations (list; an invitation's page with revoke and send again; invite).
- **FR-019**: Every screen MUST work in Arabic (right to left) and English and render its loading,
  empty, error and no-permission states where they can occur (constitution V). A page that needs
  sign-in MUST send a signed-out person to sign-in and back. Refusal messages and fixed values (roles,
  states) MUST also show in the page's language.
- **FR-020**: The screen list (`contracts/screens.md`) MUST record, per screen, which states can
  occur and which are not applicable, with the reason.

**Where the app lives, and evidence**

- **FR-021**: Reference app #1 MUST be created with `codebase new … --profile web-business` and then
  built by hand with the primitives only; its identity code is organized as the future modules
  `auth`, `organizations`, `members-roles`, `invitations` and `notifications-email`, each in its own
  module folder.
- **FR-022**: Flows 1–3 MUST pass end to end, in both languages, against the app's own database and
  a local mail catcher, as part of the app's CI.
- **FR-023**: This spec's work MUST carry the evidence the constitution requires at the time: the
  bootstrap evidence report until 005b is Done, plus `codebase verify` on the app with whatever
  checks exist.

### Out of Scope

- Projects, tasks, the audit log screen (spec 007).
- Extracting modules with manifests, `public.ts` and `codebase plan`/`apply` (specs 008–010).
- Password reset, email verification at sign-up, changing email or password, account deletion,
  organization deletion or rename, single sign-on, social sign-in, multi-factor sign-in.
- A third role or custom roles.
- Sending real email through a production provider; production mail settings are the deployer's.

### Key Entities

- **User**: a person with an account: email (unique, case-insensitive), name, language, password
  in one-way form.
- **Session**: a signed-in browser: its user, the organization it acts in, expiry.
- **Organization**: name, slug.
- **Membership**: a user in an organization with a role (owner or member); one per user and
  organization.
- **Invitation**: organization, email, role, status (pending, accepted, revoked; expired is
  derived), expiry, secret in one-way form (set when the email is sent), who invited.
- **Failed sign-in record**: email, time; used only for slowing down (FR-004).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Flows 1–3 (sign up and create organization, invite by email, accept invitation) pass
  end to end in Arabic and in English, in the app's CI.
- **SC-002**: 100% of the app's endpoints have a cross-organization case, and every case passes; an
  endpoint added without a case fails the suite.
- **SC-003**: The invitation test group (FR-016) and the permission matrix (FR-008) pass, with 0
  refused calls that changed data.
- **SC-004**: An invitation email reaches the local mail catcher within 30 seconds of the
  invitation, in the end-to-end run.
- **SC-005**: In the scripted end-to-end run, sign-up reaches the organization's start page within
  2 minutes and sign-in within 30 seconds (a smoke limit on the app's speed, not a usability
  measure).
- **SC-006**: Every screen of FR-018 renders each applicable state in both languages, proven by
  tests.
- **SC-007**: The app passes its CI and `codebase verify` with 0 failed checks and 0 high-severity
  security findings.
- **SC-008**: The work fits roadmap size M (10 engineer-days or less), measured from logged hours.

## Size

Roadmap size M. The plan estimates 11.6 engineer-days (range 9.95 to 14.25), over M; the two cuts of
the size checkpoint bring it to about 11.05. The owner chose one spec (N3 a); the overrun is logged
against SC-008. **At the checkpoint (T041, 2026-12-10)** the projection was about 11.65 days, still
over M, so both cuts were taken (owner answers Q5 and N3 a): the header's organization switcher
(FR-006, FR-018, Story 5) and changing a member's role (FR-008, Story 5); with them the projection
is about 11.1 days, an overrun of about 1.1 days logged in `work-log.md`.

## Proposed Changes Outside This Spec

- Spec 004's and 004b's packages and the design-system patterns: the ten features approved by the
  owner (research R5, answers Q4, P1, P2, N1, N2 a), released as `@codebase/primitives` 0.3.0,
  `@codebase/web-primitives` 0.2.0 and a design-system release. Spec 004's and 004b's documents are
  not edited.
- The template (and the toolkit's own check list once 005b has made it): rule 4's isolation check
  entry and a starter isolation test; whichever of 005b and 006 lands second merges rule 4's two
  parts and edits 005's check-list and evidence-report contracts in place (plan, "Rule 4
  handover").
- No constitution change.

## Assumptions

- The team task manager is built by the project owner with agents, as the roadmap says ("built by
  hand first"); its folder is a plan decision.
- One person may belong to several organizations; most belong to one.
- The inviter's language is used for the invitation email; the invitee picks their own language at
  sign-up.
- Email in development and CI goes to a local mail catcher; no email leaves the machine.
- Expiry of invitations is checked when they are used; no background sweep is needed to refuse an
  expired one.
- Stack as in specs 003 to 005: TypeScript 6.0.3, the `web-business` profile, PostgreSQL 17.
