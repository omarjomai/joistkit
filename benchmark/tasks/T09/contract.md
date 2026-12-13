---
id: T09
category: change-feature
title: Track payment after an auction closes
domain: online auctions
origin: representative
start: S2-workflow@T09
timeBoxMinutes: 120
effortMix: { generic: 10, partlyReusable: 30, domainSpecific: 60 }
reference: { seed: S2-workflow@reference, patch: reference.patch }
uiVocabulary:
  en: ["Closed", "Awaiting payment", "Paid", "Mark as paid", "Winner", "Auctions", "Status", "All"]
---

## Goal

The auction house must follow up on payment. A closed auction with a winner now waits for payment
until an Owner records it. Auctions already closed before this change must follow the new rule
too.

## Acceptance criteria

- AC1: Closing an auction that has a winner sets its status to "Awaiting payment"; closing an
  auction without bids sets it to "Closed".
- AC2: An Owner can "Mark as paid" an auction that is "Awaiting payment"; its status becomes
  "Paid". Auctioneers and Bidders have no such action.
- AC3: Auctions that were already closed with a winner before the change show "Awaiting payment";
  those closed without bids stay "Closed".
- AC4: The "Auctions" list can be filtered by the new statuses.

## Out of scope

- Payment amounts, invoices, online payment, reminders.
