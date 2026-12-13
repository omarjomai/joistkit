# Feature Specification: Web Primitives

**Feature Branch**: `004b-web-primitives`

**Created**: 2026-12-08

**Status**: In progress. Started while 004 awaits its owner task (T062, hours log); implementation
blocked until 004 is Done or the owner records an exception. The owner recorded that exception on
2026-12-08 (`work-log.md`, roadmap Revision Log), so implementation has started.

**Input**: User description: "Implement the Codebase web primitives (`slot`, `defineListPage`,
`defineFormPage`, `defineDetailPage`) with their page patterns and typed misuse checks. See
roadmap 001, spec 004b."

**Sources**:
- Roadmap `specs/001-v1-roadmap/spec.md`: Phase 1, catalog entry 004b (In, Out, Exit evidence),
  added on 2026-12-08 when 004 was split.
- `.specify/memory/constitution.md` v1.2.0: Principles II and V, the UI constraints, and
  architecture rules 5 and 8.
- `Codebase v1 Spec.md`, section "Composition language" (`slot`, `defineListPage`,
  `defineFormPage`, `defineDetailPage`) and the module folder layout (`web/pages`, `web/slots.ts`).
- Spec 004 as built on 2026-12-08: `@codebase/primitives` (server side), the generated web client,
  the "notes" fixture, and template version 2 of the `web-business` shell.

## Clarifications

### Session 2026-12-08

- Q: Where do the example pages live? → A: Option A, in the toolkit's "notes" fixture only; new
  apps get the wiring without example pages (FR-017).
- Q: How does a form page get its fields? → A: Option A, an explicit list checked against the
  command's input (FR-018).

## Dependency Status

Roadmap rule FR-007 says a child spec must not start implementation until its dependencies are
Done. 004b depends on 004. 004 is implemented (61 of 62 tasks), but its owner task T062 (log the
hours and compare them with size M) is open. So 004 is not Done.

- This spec, and later its plan, tasks and analysis, may be written now. No code, template change
  or package for 004b is written until 004 is Done or the owner records an exception.
- 004b builds on 004 as it is: the generated client (`createApiClient` and the typed `paths`), the
  operations' standard error body, and the design-system starter packages from 003.
- Nothing here changes spec 002's benchmark kit.

This spec owns none of the decisions in the roadmap's Decision Register (D1–D7).

**Proposal P3 from 004 is settled without a constitution change.** 004 asked whether page
patterns would grow the design-system starter set beyond what the constitution allows. The
constitution's UI constraints already list page patterns in the starter set ("tokens, a few base
components, page patterns, and the lint config"). 004b adds only the three patterns the page
primitives need (list, form, detail), which keeps the set minimal. The rule that the set is
"replaced, not grown, when the design-system project ships" still applies.

## User Scenarios & Testing *(mandatory)*

There are two kinds of user:
- **Coding agents** write the screens of a Codebase app.
- The **project owner** reviews them and builds reference app #1 (specs 006 and 007) with the same
  primitives.

Both need screens that are composed, not hand-built: a page binds an operation to a design-system
page pattern, and the pattern brings the layout, the four screen states and both languages. A
wrong binding is a compile error, not a broken screen found in review.

People who use the apps see the result: pages that look and behave the same everywhere, in Arabic
(right to left) and English, that never show a blank screen.

### User Story 1 - A list page from a list operation (Priority: P1)

An agent needs a "notes" screen. It writes one list page definition: which list operation feeds
it, which columns to show from each row, the page title in both languages, and what happens when a
row is chosen. It writes no layout, no request code and no loading or error handling. The page
shows the rows, and it shows a loading state, an empty state, an error state and a no-permission
state when those occur.

**Why this priority**: List screens are the most common screen in business apps, and reference
app #1 needs them first (organizations, members, invitations, projects, tasks).

**Independent Test**: In the "notes" fixture app, define the notes list page and render it against
the fixture's list operation:
1. With notes: the rows and the chosen columns appear.
2. With no notes: the empty state appears.
3. While loading, after a server error, and after a 403: the loading, error and no-permission
   states appear.
4. All of the above in English and in Arabic, with the page right to left in Arabic.

**Acceptance Scenarios**:

1. **Given** a list page bound to a list operation, **When** the operation returns rows, **Then**
   each row shows the declared columns, in the declared order, with their labels in the current
   language.
2. **Given** the same page, **When** the operation returns no rows, **Then** the empty state shows
   its message in the current language, and no table.
3. **Given** the same page, **When** the request is pending, fails, or is refused as forbidden,
   **Then** the page shows the loading, error or no-permission state, never a blank page.
4. **Given** a list with more rows than one page holds, **When** the user moves to the next page,
   **Then** the next rows are requested with the page's page size. A page size above the list
   operation's documented maximum is refused by the server (004's validation outcome), and the
   page shows the error state instead of truncating silently.
5. **Given** a page that declares a row action, **When** the user chooses a row, **Then** the app
   goes to that row's detail page.

---

### User Story 2 - Wrong page compositions fail before they run (Priority: P1)

An agent writes a list column that names a field the operation does not return, binds a form to
an operation that only reads, gives a form a field the operation does not accept, forgets the
Arabic text of a label, or fills a slot with a component that takes the wrong props. The type
checker rejects each of these at the line of the mistake.

**Why this priority**: This is why the web primitives exist, and the roadmap's exit evidence for
004b is "type tests for each page misuse case".

**Independent Test**: Run the page misuse catalog (FR-016): every case fails type-checking on its
marked line, and its correct twin passes. Cases the type system cannot express fail with a test at
start.

**Acceptance Scenarios**:

1. **Given** the page misuse catalog, **When** it is type-checked, **Then** every type-level case
   fails on its marked line with its expected error, and every correct twin passes.
2. **Given** a misuse that the type checker cannot catch (if any), **When** the catalog is written,
   **Then** that case is listed with the start-up or test check that catches it instead.

---

### User Story 3 - A form page from a command (Priority: P1)

An agent needs a "new note" screen. It writes one form page definition: which command it submits,
which input fields it shows, their labels in both languages, and where to go after success. The
form shows each field with a control that fits the field's type, sends the input through the
generated client, shows the server's validation messages next to the fields they concern, and
shows the error and no-permission states.

**Why this priority**: Every create and edit flow in reference app #1 (sign-up, invite, create
project, edit task) is a form.

**Independent Test**: In the fixture app, define the "new note" form page bound to the fixture's
create command. Submit valid input: the note is created and the app goes to the declared place.
Submit input the server rejects: each message appears next to its field, in the current language
where the app provides one. Submit as a caller without the permission: the no-permission state
appears. All of this in both languages. Loading and empty are recorded as not applicable on form
pages (FR-008).

**Acceptance Scenarios**:

1. **Given** a form page bound to a command, **When** it renders, **Then** it shows exactly the
   declared fields, each with its label in the current language and a control that fits its type.
2. **Given** valid input, **When** the user submits, **Then** the command runs once through the
   generated client, and on success the app goes to the declared destination.
3. **Given** input that the server rejects with field errors, **When** the user submits, **Then**
   each error appears next to the field named in the error, and the entered values are kept.
4. **Given** a submit in progress, **When** the user submits again, **Then** no second request is
   sent.
5. **Given** a caller without the permission, or a server that cannot be reached, **When** the user
   submits, **Then** the no-permission or error state is shown, and the entered values are kept.

---

### User Story 4 - A detail page with actions (Priority: P2)

An agent needs a "note" screen that shows one record and offers actions such as "archive". It
writes one detail page definition: which query loads the record, which fields to show, and which
commands appear as actions with their labels. Choosing an action runs the command and refreshes
the record.

**Why this priority**: Detail screens with actions (archive a project, revoke an invitation,
complete a task) follow lists and forms. P2, because lists and forms already make a usable app.

**Independent Test**: In the fixture app, define the note detail page bound to the fixture's
get-note query and its archive command. Open an existing note: its fields appear. Open a missing
note: a not-found state appears. Choose "archive": the note shows as archived. Check the four
states in both languages.

**Acceptance Scenarios**:

1. **Given** a detail page and an existing record, **When** it opens, **Then** it shows the
   declared fields with their labels in the current language.
2. **Given** a record that does not exist or belongs to another organization, **When** the page
   opens, **Then** it shows a not-found message as its empty state, not an error.
3. **Given** a declared action, **When** the user chooses it and the command succeeds, **Then** the
   record is loaded again and shows the change.
4. **Given** an action the server refuses, **When** the user chooses it, **Then** the refusal is
   shown on the page, and the record stays visible.

---

### User Story 5 - Extend a page without editing it (Priority: P2)

A module offers a page with a named extension point, such as "notes.detail.sidebar". Another part
of the app adds a panel to that point with `slot`, without editing the page. The panel gets the
props the extension point declares, such as the record being shown.

**Why this priority**: Slots are how app #2 customizes modules "through configuration and extension
points only" (Codebase v1 Spec, success targets). P2, because single-module apps work without them.

**Independent Test**: In the fixture app, let the note detail page declare a sidebar extension
point, and fill it with a small panel through `slot`. The panel appears on the detail page with the
note it receives. Remove the fill: the page still renders, with nothing in the sidebar.

**Acceptance Scenarios**:

1. **Given** a page that declares an extension point and a `slot` fill for it, **When** the page
   renders, **Then** the fill appears at that point with the declared props.
2. **Given** an extension point with no fill, **When** the page renders, **Then** nothing appears
   at that point and nothing else changes.
3. **Given** two fills for the same extension point, **When** the page renders, **Then** both appear
   in a stated, stable order.
4. **Given** a fill for an extension point of a page that the web app does not list, **When** the
   app starts, **Then** it fails, naming the point. (A fill names its point by reference to the
   page's declared point, so a point that no page declares cannot be written at all.)

---

### User Story 6 - Pages in a new app (Priority: P3)

A new app from `codebase new` is ready for pages: the web app has one place where pages and slot
fills are listed, and adding a page there makes it reachable at its path. The start page from 003
and 004 keeps working unchanged.

**Why this priority**: Reference app #1 (006) starts from a new app. P3, because the fixture
already proves the primitives; this is the wiring.

**Independent Test**: Generate a new app. Add a list page for an existing list operation and list
it in the app's page list. The page is reachable at its path, passes the app's checks, and the
start page still reports "API healthy".

**Acceptance Scenarios**:

1. **Given** a new app, **When** a page is added and listed, **Then** it is reachable at its
   declared path, and the start page still works.
2. **Given** two listed pages with the same path, **When** the app is type-checked or started,
   **Then** it fails, naming both pages.
3. **Given** a new app, **When** its full CI sequence runs, **Then** it passes steps 0–9 as in 003
   and 004.

### Edge Cases

- **Long text and wide tables**: columns truncate or wrap within the pattern's layout. In right to
  left, the column order follows the reading direction (logical start and end).
- **Numbers and dates**: shown with the formatting of the current language. Values stay as the
  server sent them; only their display changes.
- **A field the server returns as null**: shown as an empty value, not as the word "null".
- **A form for a command whose input has a field the form does not show**: allowed only if the
  field is optional or has a default; a required field missing from the form is a misuse
  (FR-016).
- **A server validation error for a field the form does not show**: shown as a form-level message,
  not lost.
- **Network loss while a form is open**: the entered values are kept; the error state offers a
  retry.
- **A slot fill that throws while rendering**: the rest of the page still renders, and the failure
  is contained to the slot's place.
- **The no-permission state on a page whose operation is public**: cannot occur, and is recorded as
  not applicable (constitution Principle V).
- **Language switched while a page is open**: labels, messages and direction change at once,
  without reloading data.

## Requirements *(mandatory)*

### Functional Requirements

**Vocabulary and locations**

- **FR-001**: The toolkit MUST provide the four web primitives `slot`, `defineListPage`,
  `defineFormPage` and `defineDetailPage`, which complete the 12 primitives of constitution
  Principle II together with 004's eight. Each has one documented home location in a module: pages
  in `web/pages/*`, slot fills in `web/slots.tsx` (`web/slots.ts` when the fills hold no markup).
- **FR-002**: Every web primitive MUST be usable only in a typed way: no `any` in its public
  signatures, and misuse fails type-checking wherever the type system can express the rule
  (FR-016).
- **FR-003**: Pages MUST reach the API only through the generated client from 004. A page binds to
  an operation by the operation's identity in the generated client, so a removed or renamed
  operation makes the page fail type-checking after regeneration.

**Pages**

- **FR-004**: A list page definition MUST declare its path, its title, the list operation that
  feeds it, the row field that holds the list, the columns to show (each a field of the row, with a
  label), its empty-state message, and MAY declare a page size, a row action that opens a detail
  page, page actions (for example "New note"), and extension points. Filters are out of scope. Paging follows the list operation's
  documented page size and maximum (004, "notes" list).
- **FR-005**: A form page definition MUST declare its path, its title, the command it submits, the
  fields it shows (each an input field of the command, with a label), its submit label, and where
  to go after success. Each field gets a control that fits its type: text, long text, number,
  yes/no, or a choice from a fixed list. Required input fields of the command MUST either appear in
  the form or have a value supplied by the page definition.
- **FR-006**: A detail page definition MUST declare its path (with the record's identifier), its
  title, the query that loads one record, the fields to show, and MAY declare actions (each a
  command, with a label and an optional confirmation) and extension points.
- **FR-007**: Every user-facing text in a page definition (titles, labels, messages) MUST be given
  in both English and Arabic. Missing a language is a type error.
- **FR-008**: Every page MUST render the loading, empty, error and no-permission states that can
  occur on it, in both languages, from the operation outcomes of 004: a pending request is
  loading; no rows, or not found, is empty; a forbidden outcome is no-permission; any other failure
  is error, with a retry. A state that cannot occur on a page is recorded as not applicable, with a
  reason, in that page's definition (its `notApplicable` list), as the constitution requires:
  - **list pages**: all four states can occur;
  - **detail pages**: all four can occur; empty is the not-found case;
  - **form pages**: error and no-permission can occur (on submit); loading and empty cannot,
    because a form loads no data before the user submits, so every form page records them as not
    applicable (a pending submit disables the submit button instead). On a form, a failed submit is
    shown by what the user can do about it: a forbidden outcome is the no-permission state; a server
    error or no answer is the error state with a retry that sends the kept values again; a
    validation outcome follows FR-009; and any other refusal (a conflict, a record not found) is the
    server's message at form level, with no retry, because sending the same input again would be
    refused again;
  - **any page whose operations are all public**: no-permission cannot occur and is recorded as not
    applicable.
  A test checks that each page's no-permission entry agrees with the API description (public
  operations have no access rule).
- **FR-009**: Server validation errors (004's `validation` outcome with field paths) MUST be shown
  next to the matching form field (every message for that field); errors for fields the form does
  not show are shown at form level. A response that is not 004's standard error body (a proxy's
  page, for example) is shown as the error state or a generic message, never a broken page.

**Page patterns**

- **FR-010**: The design-system starter set MUST gain exactly three page patterns (list, form and
  detail), one shared state panel that the three patterns use for the four screen states, and one
  base component, a button. They follow the existing rules: tokens only, no hex colors, no arbitrary values, logical
  directions, right to left in Arabic, and the design-system lint passes on them. They are
  separate from the primitives, so the design-system project can replace them later (constitution
  UI constraints).
- **FR-011**: The page patterns MUST be usable without the primitives (plain props) and MUST NOT
  call the API. The primitives connect them to operations.

**Slots**

- **FR-012**: A page MAY declare named extension points, each with a name of the form
  `<module>.<page>.<place>` and the props a fill receives. `slot(point, component)` fills an
  extension point, named by the page's declared point (which carries its name); the component's
  props MUST match the point's declared props.
- **FR-013**: Fills for one extension point render in the order they are listed in the app's
  slot list. A fill that fails to render is contained to its place, and the page keeps working.

**App wiring**

- **FR-014**: The web app MUST have one place that lists its pages and slot fills. Duplicate page
  paths MUST fail type-checking where the list is written in place (or `as const`) with literal
  paths, and at start otherwise, naming both pages. Two pages with the same id (which names their
  extension points) MUST fail at start. A fill for an extension point of a page that the list does
  not include MUST fail at start, naming the point.
- **FR-015**: New apps from `codebase new` MUST include this wiring, with no example pages, and the
  start page from 003 and 004 unchanged. Apps generated before this change are not upgraded
  (upgrades are out of v1).

**Proof**

- **FR-016**: A page misuse catalog MUST cover at least the cases below. Each is a type test that
  must fail, paired with a correct version that must pass. Cases the type system cannot express
  are checked at start, with a test:
  - (a) a list column naming a field the list operation's rows do not have;
  - (b) a list page bound to an operation that is not a list query;
  - (c) a form field naming a field the command's input does not have;
  - (d) a form page bound to an operation that is not a command;
  - (e) a form page that leaves out a required input field without supplying its value;
  - (f) a detail action naming an operation the generated client does not have;
  - (g) a label or message missing its Arabic (or English) text;
  - (h) a slot fill whose component props do not match the extension point's props;
  - (i) a slot fill for an extension point of a page that the web app does not list (start-up
    case: a fill names its point by reference, so an undeclared point cannot be written);
  - (j) two pages with the same path.
- **FR-017**: The example pages live in the toolkit only (owner answer, 2026-12-08): the "notes"
  fixture from 004 gets a list page, a form page and a detail page with one slot fill, tested in
  both languages. New apps get the wiring (FR-015) but no example pages.
- **FR-018**: A form page lists each field explicitly (owner answer, 2026-12-08). Each entry is
  checked against the command's input, and its control is constrained by the field's type: a number
  field uses a number control, a yes/no field a yes/no control, a field whose input is a fixed list
  of values a choice with its options, and a free text field a single-line text box (the default),
  a long text box or a choice. Fields whose input is a list or an object cannot be shown; the page
  gives them as fixed values. A blank field is left out of the input. An input field added to an
  operation appears on a screen only when a page lists it.
- **FR-019**: The toolkit code delivered here MUST carry the bootstrap evidence report of
  constitution Principle V (typecheck, tests, Semgrep with no high-severity finding, jscpd), and a
  freshly generated app MUST also pass it.

### Out of Scope

- Real screens of reference app #1 (specs 006 and 007).
- Navigation menus, app layout chrome beyond the page patterns, and route guards based on sign-in
  (sign-in is spec 006, decision D3).
- Client-side validation beyond what the form controls enforce (required, type, fixed choices); the
  server's validation from 004 is the source of truth.
- Bulk actions, inline editing in lists, multi-step forms, file uploads.
- List filters (a list page that passes filter fields to its operation): added by the first spec
  whose screen needs them. 004b list pages pass only `limit` and `offset`.
- Slots in non-page places (the app shell, other modules' components).
- The architecture rule checks that enforce home locations and the "no direct request calls" ban
  (spec 005).
- Upgrading apps generated by an earlier template version.

### Key Entities

- **Page definition**: a screen bound to operations: path, title, the operation or operations it
  uses, the fields or columns it shows, texts in both languages, extension points.
- **Page pattern**: a design-system layout for a kind of screen (list, form, detail) with its four
  states; knows nothing of operations.
- **Extension point**: a named place on a page, with the props a fill receives.
- **Slot fill**: a component placed into an extension point by `slot`.
- **Page list**: the one place in the web app that lists its pages and fills.
- **Screen state**: loading, empty, error or no-permission, each with texts in both languages, or
  recorded as not applicable.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of page misuse catalog cases (at least 10, FR-016) fail with their expected
  error: type-level cases on their marked line, start-up cases at start. 100% of their correct
  versions pass.
- **SC-002**: The example list, form and detail pages are built only from page primitives: their
  definition files contain 0 direct request calls, 0 hand-written API types and 0 hand-written
  layout markup (only the slot fill's small panel is a component).
- **SC-003**: For each example page, every applicable state (loading, empty, error, no-permission)
  is tested in both languages: at most 3 pages × 4 states × 2 languages = 24 state checks, each
  passing or recorded as not applicable with a reason.
- **SC-004**: Adding a list page for an existing list operation changes at most 2 hand-written files:
  the page file and the app's page list.
- **SC-005**: The page patterns and the example pages pass the design-system lint with 0 findings,
  and every example page renders right to left in Arabic with no hard-coded direction.
- **SC-006**: A new app from `codebase new` still passes its full CI sequence (steps 0–9) and 003's
  and 004's end-to-end tests.
- **SC-007**: The implementation fits roadmap size M (10 engineer-days or less), measured from
  logged hours.
- **SC-008**: The bootstrap evidence for the toolkit and for a fresh app shows 0 high-severity
  security findings and 0 duplicated blocks above the threshold in hand-written code.

## Assumptions

- Stack as in 003 and 004: React + Vite single-page app, the generated client from 004, TanStack
  Query for requests (already in the shell), React Router for paths (already in the shell), the
  design-system starter packages, and English and Arabic dictionaries as in the start page.
- TypeScript 6.0.3 as in the shell (an open owner question in 003, which 004b does not answer).
- Pages bind to operations through the generated client's typed paths. The page primitives do not
  read the server's Zod schemas: web code only knows what the generated description says (004,
  rule 5).
- The no-permission state comes from the server's forbidden outcome. Until sign-in exists (006),
  apps use the anonymous actor, so the fixture's tests drive that state with a test actor, as 004's
  database tests do.
- Paging uses `limit` and `offset` inputs with the maximum documented by the list operation, as the
  004 fixture's `list-notes` does.
- Display formatting of numbers and dates follows the current language's conventions from the
  browser; no formatting library is added.
- Size estimate from 004 research R1: 5–7 engineer-days, inside size M.
