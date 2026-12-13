---
id: T10
category: change-feature
title: Volunteer phone must be a valid mobile number
domain: non-profit association management
origin: representative
start: S1-backoffice@T10
timeBoxMinutes: 120
effortMix: { generic: 20, partlyReusable: 20, domainSpecific: 60 }
reference: { seed: S1-backoffice@reference, patch: reference.patch }
uiVocabulary:
  en: ["Volunteers", "Phone", "Mobile number", "Needs update", "Save", "Edit"]
---

## Goal

The association now contacts volunteers by SMS, so "Phone" becomes a required "Mobile number" in
the local format: 10 digits starting with 05. Volunteers saved earlier with a missing or invalid
number must be easy to find and fix.

## Acceptance criteria

- AC1: The volunteer form shows the field as "Mobile number" and refuses to save when it is empty
  or not 10 digits starting with 05, showing a message next to the field.
- AC2: Spaces and dashes typed in the number are accepted and removed before saving.
- AC3: Volunteers saved before the change with a missing or invalid number show "Needs update" in
  the list and on their detail page, until a valid number is saved.
- AC4: The volunteers list shows the "Mobile number" column.

## Out of scope

- Sending SMS, international numbers, phone verification.
