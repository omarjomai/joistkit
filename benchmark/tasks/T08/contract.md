---
id: T08
category: change-feature
title: Only owners may delete volunteers
domain: non-profit association management
origin: representative
start: S1-backoffice@T08
timeBoxMinutes: 120
effortMix: { generic: 30, partlyReusable: 30, domainSpecific: 40 }
reference: { seed: S1-backoffice@reference, patch: reference.patch }
uiVocabulary:
  en: ["Volunteers", "Delete", "Edit", "Owner", "Coordinator", "Viewer"]
---

## Goal

A coordinator deleted volunteers by mistake. From now on, deleting a volunteer is reserved to the
association's Owner. Coordinators keep every other right they have today.

## Acceptance criteria

- AC1: A Coordinator no longer sees "Delete" on the volunteers list or detail page.
- AC2: A delete attempt made by a Coordinator outside the screens is refused, and the volunteer
  still exists afterwards.
- AC3: An Owner can still delete a volunteer.
- AC4: A Coordinator can still add and edit volunteers.

## Out of scope

- Archiving or restoring volunteers, other role changes.
