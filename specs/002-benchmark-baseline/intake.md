# Project intake (task T070)

Status: **accepted by the owner on 2026-10-19** as the basis for T01–T10 ("keep the drafts").
T01–T03 come from projects 3, 1 and 2 below. The seven add/change tasks (T04–T10) are
**representative** (spec FR-002): the intake has no confirmed post-launch changes, so they were
written to fit the slots and accepted as realistic. Remaining **TO CONFIRM** items are not needed
for the task set.

Prepared by the assistant on 2026-10-19 from the owner's
private professional record (not in this repository; §6 and §9) and
the owner's answers of 2026-10-19 (marked "owner, 2026-10-19"). Every line marked **TO CONFIRM**
is still unknown; nothing there was invented.

Sanitized per FR-002: no client or company names, no URLs, no people, no code.
No domain below is a team task manager (FR-006).

---

## Project 1

**Domain**: public online auctions with live bidding (companies and individuals), plus an
in-room saleroom client.

**Who uses it**: bidders (companies and individuals), auction staff running a live saleroom.
Admin/organizer roles: **TO CONFIRM**.

**Core entities**: Auction, Lot, Bid (amount, bidder, time, order), Bidder.
Key fields beyond these: **TO CONFIRM**.

**Workflows**:
- Auction: draft → published → live → closed (owner, 2026-10-19). Who moves each step:
  **TO CONFIRM**.
- Bid: each bid is a transaction processed in order. Same amount as another bid: the first
  committed wins, the other is rejected. Different amounts: both are accepted in order and the
  higher one leads. (Record §9 story 3.)

**Screens**: live auction view with real-time bids (web and desktop). Lists, filters and admin
screens: **TO CONFIRM**.

**Notifications or jobs**: **TO CONFIRM** (for example outbid alerts, auction-ending reminders).

**Languages**: Arabic, RTL (owner, 2026-10-19).

**A feature added after the first release**: an offline-capable desktop client. The saleroom runs
the auction on a local database and syncs to the server when the connection returns. (Record §6,
§9 story 1.)

**A rule changed after the first release**: **TO CONFIRM**.

**Rough effort when you built it**: **TO CONFIRM**.

---

## Project 2

**Domain**: management platform for non-profit associations (members, volunteers,
access control).

**Who uses it**: two sides (owner, 2026-10-19): a **back office** for association staff,
organized in groups with levels, and a **portal**. Who uses the portal and what they may do
there: **TO CONFIRM**.

**Core entities**: User, Group, Group level, Record rule (which records a role may see or edit),
Volunteer. Other entities and key fields: **TO CONFIRM**.

**Workflows**:
- Access: permissions are configuration, not code. Each role and level has a configuration per
  module saying what it can do; endpoints check one or more permissions. (Record §9 story 4.)
- Business workflows with states (back office and portal): **TO CONFIRM**.

**Screens**: back office: volunteers dashboard; users list with search; access-management
screens (groups, levels, record rules). Portal screens: **TO CONFIRM**.

**Notifications or jobs**: **TO CONFIRM**.

**Languages**: Arabic, RTL (owner, 2026-10-19; the front end has shared i18n with locale config
and RTL providers).

**A feature added after the first release**: **TO CONFIRM** (candidate from the record: record
rules or group levels, if they came after launch).

**A rule changed after the first release**: **TO CONFIRM**.

**Rough effort when you built it**: **TO CONFIRM**.

---

## Project 3

**Domain**: recruitment of housekeepers (domestic workers): browse candidate CVs and hire
(owner, 2026-10-19).

**Who uses it**: households or employers looking to hire; who manages the CVs (agency staff or
admin): **TO CONFIRM**.

**Core entities**: Candidate CV, Hire (employer, candidate, date). Other entities and fields:
**TO CONFIRM**.

**Workflows**: browse CVs → view a CV → hire (owner, 2026-10-19). Further states after
"hire" (for example contract, arrival) and who moves them: **TO CONFIRM**.

**Screens**: CV list, CV details, hire action. Filters (for example nationality, experience):
**TO CONFIRM**.

**Notifications or jobs**: **TO CONFIRM**.

**Languages**: Arabic, RTL (owner, 2026-10-19).

**A feature added after the first release**: **TO CONFIRM**.

**A rule changed after the first release**: **TO CONFIRM**.

**Rough effort when you built it**: **TO CONFIRM**.

---

## Project 4

**Domain**: online restaurant ordering with delivery management and a restaurant admin
(owner chose it, 2026-10-19).

**Who uses it**: customers (order online), delivery drivers, restaurant staff/owners (admin).
Exact permissions: **TO CONFIRM**.

**Core entities**: Order, Restaurant, Driver, Subscription. Key fields: **TO CONFIRM**.

**Workflows**:
- Delivery: an order is assigned to a driver, and the driver is tracked in real time (record §6).
- Order states (for example placed → preparing → out for delivery → delivered): **TO CONFIRM**.

**Screens**: customer ordering; delivery assignment and live driver map; admin dashboard with
subscriptions and statistics (record §6). Details: **TO CONFIRM**.

**Notifications or jobs**: **TO CONFIRM**.

**Languages**: **TO CONFIRM**.

**A feature added after the first release**: **TO CONFIRM**.

**A rule changed after the first release**: **TO CONFIRM**.

**Rough effort when you built it**: **TO CONFIRM**.

---

## Still open (short answers are fine)

1. For each project, one feature added after launch and one rule that changed.
2. Who moves each workflow step (auction steps, hiring, orders)?
3. The associations portal: who uses it, and for what?
4. Restaurant app: Arabic too?
5. Rough effort per project (weeks or months).
