# Contract: Task Contract Format

File: `benchmark/tasks/<id>/contract.md`. YAML front matter is validated by `TaskFrontMatter` in
`benchmark/harness/src/schemas.ts` on every load and by `bench freeze`. The agent receives
`TASK.md`: the title, the body, and the UI vocabulary only (no domain, reference or effort mix).

```markdown
---
id: T04
category: add-feature            # create-app | add-feature | change-feature
title: Invite members by email
domain: field-service scheduling # business domain (FR-006); never "team task manager"
origin: representative           # real (from a delivered project) | representative (FR-002)
start: S1-backoffice@T04         # empty (create-app only) | <seed bundle>@<variant tag>
timeBoxMinutes: 180              # 480 create-app, 180 add-feature, 120 change-feature
effortMix: { generic: 70, partlyReusable: 20, domainSpecific: 10 }
reference: { seed: S1-backoffice@reference }               # add `patch: reference.patch` for change tasks
uiVocabulary:
  en: ["Members", "Invite member", "Email", "Role", "Send invitation", "Revoke", "Accept invitation"]
---

## Goal
One paragraph in business language.

## Acceptance criteria
- AC1: An owner can invite an email address with a role; the invitee receives an email with a link.
- AC2: ...

## Out of scope
- ...
```

Rules:

- `timeBoxMinutes` must match the category; create-app tasks start `empty`, add and change tasks
  start from a seed; benchmark tasks must have `domain`, `origin`, `effortMix` and `reference`.
- Every acceptance criterion has at least one Playwright test in `acceptance/` whose title starts
  with its ID (`AC1 …`), using only the helpers in `tasks/_support/` (`app.ts`, `backoffice.ts`,
  `auctions.ts`, …), the common UI vocabulary and the task's UI vocabulary. The helpers rely only on
  UI vocabulary and the labels listed in `STACK.md`, plus one documented exception: the request
  replay of T08 AC2 (`backoffice.ts`), which captures the Owner's delete in the browser and replays
  it from another session, with the Owner's own replay as a positive control (research R8).
- Optional `before/` folder (seeded tasks only), for criteria about records saved before the change
  (T09 AC3, T10 AC3): its Playwright specs run on the start state, then the candidate is built on
  the same compose project and database volume and `acceptance/` runs (research R8). Before specs
  create the records through the screens and save what the acceptance specs need (accounts,
  titles) with `saveBeforeState(key, value)` from `tasks/_support/before.ts`; acceptance specs read
  it with `loadBeforeState(key)`. The harness passes a fresh JSON file per acceptance run in
  `BEFORE_STATE_FILE`. `validate-task` requires the before specs to pass on the start state.
- Optional `review-notes.md`, for what no black-box check can prove (for example T04 AC4's 7-day
  expiry, research R8): the items the reviewer checks in the code. `bench review start` prints it;
  gaps are recorded as review issues. It is never part of `TASK.md`, and like every file under
  `tasks/` it is covered by the manifest fingerprint.
- Criteria describe behavior a user can observe; never routes, tables, files, or libraries.
- Content is sanitized: no client names, real people, real data, or credentials.
- The 10 contracts together satisfy FR-001 (3/4/3) and FR-005 (mix within ±10 of 40/30/30,
  weighted by time box), checked by `bench freeze`. Their domains are listed in the baseline report
  so roadmap decision D4 picks the app #2 domain outside them.
