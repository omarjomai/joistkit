---
id: T07
category: add-feature
title: Close auctions automatically at their end time
domain: online auctions
origin: representative
start: S2-workflow@T07
timeBoxMinutes: 180
effortMix: { generic: 30, partlyReusable: 30, domainSpecific: 40 }
reference: { seed: S2-workflow@reference }
uiVocabulary:
  en: ["Ends at", "Closed", "Closed automatically", "Winner", "Highest bid"]
---

## Goal

Auctioneers forget to close auctions. A live auction must close by itself once its end time has
passed, with the same outcome as a manual close, even when nobody has the page open.

## Acceptance criteria

- AC1: A "Live" auction whose "Ends at" time has passed becomes "Closed" within 2 minutes without
  any user action, and its page shows "Closed automatically".
- AC2: When it had bids, the highest bidder is shown as "Winner" and receives the same "you won"
  email as after a manual close.
- AC3: When it had no bids, it closes with no winner and no email is sent.
- AC4: Bids placed after "Ends at" are rejected, even before the automatic close has run.
- AC5: Draft and Published auctions whose "Ends at" time has passed are not changed.

## Out of scope

- Extending the end time when a late bid arrives, reminders before the end.
