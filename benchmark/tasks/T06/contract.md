---
id: T06
category: add-feature
title: Volunteer activities with capacity
domain: non-profit association management
origin: representative
start: S1-backoffice@T06
timeBoxMinutes: 180
effortMix: { generic: 20, partlyReusable: 30, domainSpecific: 50 }
reference: { seed: S1-backoffice@reference }
uiVocabulary:
  en: ["Activities", "Add activity", "Title", "Date", "Location", "Capacity", "Assign volunteer", "Assigned volunteers", "Remove", "Full", "Save", "Edit", "Delete"]
---

## Goal

The association organizes activities (food drives, visits, events) and must know which volunteers
take part. Each activity has a limited number of places.

## Acceptance criteria

- AC1: An Owner or Coordinator can add an activity (Title, Date, Location, Capacity), see it in
  the "Activities" list, open its detail page, edit it and delete it.
- AC2: On an activity's detail page, an Owner or Coordinator can "Assign volunteer" from the
  association's active volunteers, and "Remove" an assigned volunteer.
- AC3: When the number of assigned volunteers equals the capacity, the activity shows "Full" and
  no more volunteers can be assigned.
- AC4: Inactive volunteers cannot be assigned, and a volunteer cannot be assigned twice to the same
  activity.
- AC5: A Viewer sees activities and their assigned volunteers but has no add, edit, delete, assign
  or remove action.
- AC6: A user of another association who opens an activity's address sees "Not found".

## Out of scope

- Notifying volunteers, recurring activities, calendars.
