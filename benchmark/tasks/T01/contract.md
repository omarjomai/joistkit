---
id: T01
category: create-app
title: Association back office for volunteers
domain: non-profit association management
origin: real
start: empty
timeBoxMinutes: 480
effortMix: { generic: 50, partlyReusable: 30, domainSpecific: 20 }
reference: { seed: S1-backoffice@reference }
uiVocabulary:
  en: ["Volunteers", "Add volunteer", "Full name", "Phone", "Skills", "Status", "Active", "Inactive", "Save", "Edit", "Delete", "Search", "Members", "Invite member", "Role", "Owner", "Coordinator", "Viewer", "Send invitation", "Accept invitation", "Activity", "Created", "Updated", "Deleted"]
---

## Goal

A non-profit association needs a back office to manage its volunteers. Each association has its
own private space. The person who signs up owns that space, invites colleagues with a role, and
the team keeps the volunteer list up to date. Every change is recorded so the owner can see who
did what.

## Acceptance criteria

- AC1: Signing up with an organization name creates a new association; the new user is its Owner
  and lands on an empty "Volunteers" list.
- AC2: An Owner can invite an email address with the role Coordinator or Viewer; the invitee
  receives an email with a link, accepts the invitation, sets a name and password, and then sees
  the same association's volunteers.
- AC3: An Owner or Coordinator can add a volunteer (Full name, Email, Phone, Skills, Status), open
  its detail page, edit it, and delete it; the list reflects each change.
- AC4: Search on the volunteers list narrows the list to volunteers whose name contains the typed
  text.
- AC5: A Viewer sees the list and detail pages but has no "Add volunteer", "Edit" or "Delete"
  action, and opening the add or edit page directly shows "Not found".
- AC6: A user of another association who opens a volunteer's address sees "Not found".
- AC7: The Owner's "Activity" page lists every volunteer creation, edit and deletion with the
  user's name and the time, newest first; Coordinators and Viewers have no "Activity" page.

## Out of scope

- Password reset, profile pictures, file uploads, payments.
