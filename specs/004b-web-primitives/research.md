# Research: Web Primitives (spec 004b)

**Date**: 2026-12-08. Planning only: nothing was installed, built or run. Pins come from the 004
toolkit and template version 2 as built on 2026-12-08.

**Tags**:
- **[Q1]** FR-017 = A: the example pages live in the toolkit's "notes" fixture only.
- **[Q2]** FR-018 = A: form fields are listed explicitly and checked against the command's input.
- **[TS]**, **[AGE]**: the open spec 003 decisions (TypeScript 6.0.3 or 7, pnpm release age). 004b
  builds on 003's current state, as 004 did.

## R1 – Size and cuts

Estimated bottom-up, in engineer-days:

| Work | Days |
| --- | --- |
| Page patterns (list, form, detail), a shared state panel, and one `Button` component, in both languages, with design-system lint and component tests | 1.25 |
| `@codebase/web-primitives`: typing against the generated client (R3), list, form and detail runtime (R5), `slot` (R6), `createWebApp` (R7) | 2.25 |
| Generator change: the client registers its `paths` type (R3); package release scripts | 0.25 |
| Page misuse catalog (10 cases), reusing 004's harness | 0.75 |
| Fixture pages for "notes" and the state tests (up to 24 checks) [Q1] | 1.0 |
| Template version 3 wiring, lockfile, end-to-end runs | 0.75 |
| Evidence, review | 0.5 |
| **Total** | **6.75** |

Inside size M (10) with a margin of about 3 days. Prepared cut, in case Phase 3 of `tasks.md` takes
more than 3.5 days: move detail-page action confirmations and slot ordering beyond "listed order"
to the first consumer (006 or 007), and record this in `work-log.md`. Nothing grows instead.

## R2 – A separate web package [Q2 of 004]

- **Decision**: a new toolkit package `packages/web-primitives` (`@codebase/web-primitives`),
  vendored into apps like `@codebase/primitives` (004 research R2): built, packed twice,
  lockfile-pinned. The web app depends on it; the API does not.
- **Rationale**: the server package must not pull React, TanStack Query or React Router into the
  API, and the web package must not pull Nest, Drizzle or `pg` into the browser bundle. Two
  packages keep each side's dependencies to its own side (architecture rule 7).
- **Peers**: `react` 19.3.1, `react-dom`, `@tanstack/react-query` 5.104.5, `react-router` 8.5.0,
  `openapi-fetch` 0.17.0, and the design-system packages `@codebase/ds-components` and
  `@codebase/ds-patterns` (vendored; `blockExoticSubdeps` forbids one vendored package depending
  on another, so they are peers that the app pins).
- **Release**: `scripts/primitives-release.ts` grows a second package, sharing `scripts/pack.ts`.
  `template.json` gains `webPrimitives`. **Alternative rejected**: one package with two entry
  points; pnpm would install the React peers into the API too.

## R3 – Typing pages against the generated client

- **Decision**: the generated `api.ts` registers its `paths` type with the web package through
  module augmentation, the same pattern TanStack Router uses:
  `declare module '@codebase/web-primitives' { interface Register { paths: paths } }`. The page
  primitives read `Register['paths']`, so a page names an operation by its path
  (`'/api/notes/list-notes'`) and every field, column and action is checked against that
  operation's input and output.
- **Derived types** (from openapi-fetch's path types):
  - list operations: paths with a `get` whose 200 body has at least one array field (the rows);
  - commands: paths with a `post` and a JSON request body;
  - record queries: paths with a `get` whose input has an `id` and whose 200 body is an object.
- **Generator change**: `codebase-gen` writes the augmentation into `api.ts` (a few lines), so
  `@codebase/primitives` goes to 0.2.0 and every app's `api.ts` regenerates. Apps without the web
  package are unaffected: the augmentation is behind a type-only import that the app always has
  once template version 3 lists the package.
- **Alternatives**: a generated `pages.ts` exporting pre-typed primitives (rejected: the
  primitives would not be the package's own exports, which the catalog and spec 005's location
  rules expect); passing the `paths` type to every call (rejected: noisy and easy to get wrong).

## R4 – Page patterns in the design-system starter set

- **Decision**: `@codebase/ds-patterns` gains `ListPage`, `FormPage`, `DetailPage` and a shared
  `PageState` (loading, empty, error with retry, no-permission). `@codebase/ds-components` gains
  `Button` (primary, secondary, danger). Form controls (text, long text, number, yes/no, choice)
  are native elements styled with tokens inside `FormPage`, not new components, to keep the set
  minimal (constitution UI constraints; settles 004's P3 without an amendment).
- The patterns take plain props (texts already in the current language, rows, field values,
  callbacks) and never call the API (FR-011). They extend `SimplePage`'s layout.
- Logical properties only; tables use `text-start`, and column order follows the reading
  direction. The design-system lint (003) runs on them.

## R5 – Runtime: data, states and languages

- **Data**: TanStack Query, already in the shell. List and detail pages use `useQuery` with the
  operation path and input as the key; forms use `useMutation`; detail actions invalidate the
  record's query on success (FR-006).
- **States from 004's outcomes** (FR-008): pending → loading; 200 with no rows, or 404 → empty;
  403 → no-permission; any other failure (including no answer) → error with retry. Retries are off
  for 4xx outcomes, so a forbidden page does not sit in "loading".
- **Not applicable states** (spec FR-008): form pages always record `loading` and `empty` (no data
  is loaded before submit); a page whose operations are all public (`security: []` in the
  description) records `no-permission`. Each page lists them in `notApplicable` with a reason; a
  test (tasks T045) checks that every page's `no-permission` entry agrees with the description.
- **Page size**: `pageSize` is sent as `limit`. The page does not know the operation's maximum (it
  is in `openapi.json`, not in the generated types); above it the server answers 400 and the page
  shows the error state, which a test covers.
- **Filters**: out of scope (spec Out of Scope); list pages send only `limit` and `offset`.
- **Languages**: page texts are `{ en, ar }` (FR-007; a missing key is a type error). The built-in
  state texts (loading, error, retry, no-permission) ship in both languages in the package. The
  current language comes from a `language` prop on `createWebApp`'s provider; the shell passes its
  existing `useLanguage()` value, so switching language changes texts and direction at once.
- **Server validation errors** (FR-009): the `validation` body's `issues[].path` is matched to a
  listed field by its first path segment; unmatched issues show at form level.
- **Double submit**: the submit button is disabled while the mutation is pending.

## R6 – Slots

- **Decision** (as built): a page declares extension points by name, `slots: ['sidebar']`, and
  their props come from the page kind: `{ rows }` on list pages, `{ record }` on detail pages,
  typed from the operation, so no hand-written props type is needed. The page definition then
  exposes `page.slots.sidebar`, a point object carrying its name `notes.detail.sidebar`.
  `slot(page.slots.sidebar, Panel)` fills it; `Panel`'s props must match (misuse case h).
- **Unknown points** (misuse case i): a fill can only name a point object, so a point "that no page
  declares" cannot be written. What can happen is a fill for a page that the app does not list;
  `createWebApp` refuses it at start, naming the point.
- **Order and failures** (FR-013): fills render in the order of the app's slot list. Each fill
  sits in a React error boundary, so one failing fill leaves the page working.
- **Source spec difference**: the Codebase v1 spec shows `slot('tasks.detail.sidebar', Panel)`
  with a string. 004b passes the point object instead, which keeps the name (for the graph in spec
  011) and makes the props check possible without a global registry. Spec FR-012 records this.

## R7 – App wiring

- **Decision**: `createWebApp({ pages, slots })` (not a primitive, like 004's `createServer`)
  returns the routes for React Router and a provider. The shell's `main.tsx` adds them next to the
  start page route. Pages and fills are listed in `apps/web/src/pages.ts` (FR-014).
- **Duplicate paths** (misuse case j): checked at type level for literal paths (the same
  intersection technique as 004's duplicate module ids) and again at start.
- **Home locations** (FR-001): pages in `<module>/web/pages/*.tsx`, fills in `<module>/web/slots.tsx`,
  inside `apps/web/src/`. Spec 005 turns locations into checks.

## R8 – Misuse catalog

- **Decision**: `packages/web-primitives/tests/misuse/`, with the same `*.fail.ts` / `*.ok.ts`
  convention and `// expect-error` markers as 004. The harness is reused from
  `packages/primitives/tests/misuse/harness.ts` by import (one copy, no clone). Cases run against
  the generated client of the "notes" fixture from 004.
- Start-up cases: (i) a fill for a page not listed, and (j) duplicate paths that are not literals.

## R9 – Tests and proof [Q1]

- **Component tests** (Vitest, jsdom, Testing Library), in the toolkit: each example page in each
  applicable state in both languages, with the generated client's `fetch` stubbed (as the shell's
  start-page tests do). Up to 24 checks (SC-003).
- **Patterns**: rendered without the primitives in both languages; the design-system lint runs on
  their source and on the example pages (SC-005).
- **Fixture pages**: `packages/web-primitives/tests/fixture/notes/web/` — list, form ("new note")
  and detail with an archive action and one slot fill, against 004's fixture client.
- **Template**: one end-to-end check in a fresh shell (004's `shell-feature` test extended): add a
  list page for the new module's list operation, list it in `pages.ts`, and the checks pass
  (SC-004, SC-006). No Playwright page test in the shell, because new apps have no pages [Q1].

## R10 – Template version 3

- Vendor `@codebase/web-primitives` 0.1.0 and `@codebase/primitives` 0.2.0; regenerate `api.ts`
  (with the augmentation); add `apps/web/src/pages.ts` (empty lists) and wire `createWebApp` in
  `main.tsx`; add the two design-system package updates (`ds:release`, design-system 0.2.0).
- 003's and 004's end-to-end suites must pass unchanged.
