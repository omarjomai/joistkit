---
id: T05
category: add-feature
title: Activity log for owners
domain: non-profit association management
origin: representative
start: S1-backoffice@T05
timeBoxMinutes: 180
effortMix: { generic: 40, partlyReusable: 40, domainSpecific: 20 }
reference: { seed: S1-backoffice@reference }
uiVocabulary:
  en: ["Activity", "Created", "Updated", "Deleted", "Volunteer", "By", "When"]
---

## Goal

Owners need to know who changed what. Every change to a volunteer must be recorded and shown to
the association's Owner, and to nobody else.

## Acceptance criteria

- AC1: Creating, editing and deleting a volunteer each add one entry to the "Activity" page
  showing the action, the volunteer's name, the user's name and the time, newest first.
- AC2: An edit entry shows which fields changed, with old and new values.
- AC3: Only Owners see the "Activity" page; Coordinators and Viewers have no link, and opening it
  directly shows "Not found".
- AC4: An Owner sees only their own association's entries.

## Out of scope

- Recording sign-ins or invitation events, exporting the log, deleting entries.
