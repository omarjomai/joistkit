---
id: T04
category: add-feature
title: Invite members by email
domain: non-profit association management
origin: representative
start: S1-backoffice@T04
timeBoxMinutes: 180
effortMix: { generic: 60, partlyReusable: 30, domainSpecific: 10 }
reference: { seed: S1-backoffice@reference }
uiVocabulary:
  en: ["Members", "Invite member", "Email", "Role", "Coordinator", "Viewer", "Send invitation", "Pending", "Revoke", "Accept invitation", "Invitation expired"]
---

## Goal

Today an association has a single user. The Owner must be able to bring colleagues in by email,
with a role, and stay in control of pending invitations.

## Acceptance criteria

- AC1: An Owner can invite an email address with the role Coordinator or Viewer; the invitee
  receives an email with a link.
- AC2: Following the link and choosing "Accept invitation" (with a name and password) makes the
  invitee a member of the same association with the chosen role.
- AC3: The "Members" page lists pending invitations as "Pending"; the Owner can "Revoke" one, and
  its link then shows "Invitation expired".
- AC4: An invitation link older than 7 days, or already used, shows "Invitation expired".
- AC5: Coordinators and Viewers have no "Invite member" action.

## Out of scope

- Changing a member's role, removing members, resending invitations.
