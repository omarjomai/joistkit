---
id: T02
category: create-app
title: Online auctions with live bidding
domain: online auctions
origin: real
start: empty
timeBoxMinutes: 480
effortMix: { generic: 35, partlyReusable: 30, domainSpecific: 35 }
reference: { seed: S2-workflow@reference }
uiVocabulary:
  en: ["Auctions", "New auction", "Title", "Description", "Starting price", "Bid increment", "Ends at", "Save", "Draft", "Published", "Live", "Closed", "Publish", "Start", "Close", "Place bid", "Amount", "Highest bid", "Winner", "Members", "Add member", "Role", "Owner", "Auctioneer", "Bidder", "Set password"]
---

## Goal

An auction house runs online auctions. Auctioneers prepare an auction, publish it, open it for
bidding and close it. Bidders place bids while it is live. Bids are processed strictly in order,
and everyone involved is told by email when something important happens to them.

## Acceptance criteria

- AC1: Signing up creates an auction house whose first user is its Owner. The Owner can add a
  member (Name, Email, Role Auctioneer or Bidder); the member receives an email with a link to
  "Set password" and can then sign in.
- AC2: An Auctioneer can create an auction (Title, Description, Starting price, Bid increment,
  Ends at); it starts as "Draft" and Bidders do not see it ("Not found" when opened directly).
- AC3: An auction moves only Draft → Published → Live → Closed, through "Publish", "Start" and
  "Close", available only to Owners and Auctioneers and only in the matching state.
- AC4: While an auction is "Live", a Bidder can place a bid. The first bid must be at least the
  starting price; every later bid must be at least the highest bid plus the bid increment.
  Rejected bids show a message and do not change the "Highest bid".
- AC5: When two bids of the same amount arrive, only the first is accepted.
- AC6: A Bidder whose bid is beaten receives an "outbid" email naming the auction.
- AC7: After "Close", the auction shows the "Winner" (the highest bidder) and that Bidder receives
  a "you won" email; no more bids are accepted.

## Out of scope

- Payments, shipping, automatic closing at "Ends at", images, bidders from other auction houses.
