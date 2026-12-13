---

description: "Task list for 004b Web Primitives"
---

# Tasks: Web Primitives

**Input**: Design documents from `specs/004b-web-primitives/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. The spec requires them: FR-016 misuse catalog, FR-008 and SC-003 screen
states in both languages, and constitution Principle V. Within each phase, tests come before the
code they cover.

**Organization**: Grouped by user story. Paths are relative to the repository root. Unit tests,
component tests (jsdom) and the misuse harness run on Windows and Linux; the end-to-end steps run
in WSL in the synced copy (`bash scripts/sync-wsl.sh`), as in 003 and 004.

**Answers**: Q1 = A and Q2 = A (owner, 2026-12-08). [Q1] marks tasks that exist because the
example pages live in the toolkit fixture only.

## Markers

- **OWNER**: only the project owner does this task. An agent must not do or simulate it.
- **004 block (FR-007)**: every task from T003 onward was blocked until T001. The owner recorded
  the exception on 2026-12-08 (T001), so the block is lifted.
- **→0NN**: a later spec changes or extends this result.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US6, from spec.md

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Clear the gate, record a baseline, and add the package to the toolkit workspace.

- [X] T001 OWNER: mark spec 004 Done by finishing its owner task T062 (hours log), or record in
  `specs/004b-web-primitives/work-log.md` an exception that allows 004b to be implemented first.
  This is the 004 block (roadmap FR-007): T003 onward waits for it.
  Done note: the owner recorded the exception on 2026-12-08 (work-log Decisions; roadmap Revision Log).
- [X] T002 Create `specs/004b-web-primitives/work-log.md` (resume note, decisions, timeline, effort
  log, follow-ups) and `specs/004b-web-primitives/evidence.md` (command, environment, exit status,
  date, result). Documents only; not blocked by T001.
- [X] T003 Record the baseline in `specs/004b-web-primitives/evidence.md`:
  - toolkit `pnpm typecheck` and `pnpm test` (004 count: 223) on Windows and in WSL;
  - the end-to-end suite in WSL (004 count: 51);
  - `node scripts/hash-shell.ts` (004 count: 55 lines);
  - the sha256 of every vendored `.tgz` in `templates/web-business/vendor/`.
  Done note: the tree was unchanged since 004's final run (004 evidence rows 40–41), so that run is the baseline; Windows re-checked (evidence row 1).
- [X] T004 Create `packages/web-primitives/package.json` (`@codebase/web-primitives` 0.1.0,
  `type: module`, `exports` to `dist`, peers `react`, `react-dom`, `@tanstack/react-query`,
  `react-router`, `openapi-fetch`, `@codebase/ds-components`, `@codebase/ds-patterns` at the
  template's pins) and `packages/web-primitives/tsconfig.build.json` (as the design-system
  packages, with JSX). Add the package to `pnpm-workspace.yaml`, a `web-primitives` project to
  `vitest.config.ts` (`packages/web-primitives/tests/unit/**` and `tests/misuse/**/*.test.ts`,
  jsdom), and the package to the root `tsconfig.json` (excluding `tests/misuse/*.fail.ts`). Give
  `packages/web-primitives` dev dependencies `@codebase/ds-components` and `@codebase/ds-patterns`
  as `workspace:*`, so the toolkit resolves the design-system sources (apps get the vendored
  releases). Add `@tanstack/react-query` 5.104.5, `react-router` 8.5.0 and `openapi-fetch` (already
  present) as root dev dependencies if missing, and run `pnpm install`.
  Done note: inside the toolkit, `tsconfig.json` `paths` and the vitest `alias` map `@codebase/ds-components`, `@codebase/ds-patterns` and `@codebase/web-primitives` to their sources (apps get the built, vendored releases). `@codebase/ds-patterns` gains `@codebase/ds-components` as a peer (it uses `Button`).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared pieces every page uses: the button and state panel, texts and languages,
the `Register` typing, outcome-to-state mapping, the misuse harness, and the fixture test setup.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T005 [P] Add `Button` (tones primary, secondary, danger) to
  `packages/design-system/components/src/button.tsx` and its export, with
  `packages/design-system/components/tests/button.test.tsx` (tones, disabled, logical classes
  only). Contract: contracts/page-patterns.md.
- [X] T006 [P] Add `PageState` (loading, empty, error with retry, no-permission; `role="status"`,
  `data-state`) to `packages/design-system/patterns/src/page-state.tsx` and its export, with
  `packages/design-system/patterns/tests/page-state.test.tsx` in both directions.
- [X] T007 Implement `packages/web-primitives/src/text.ts` (`Text = { en, ar }`, `Language`),
  `src/i18n.ts` (built-in state texts in both languages), and `src/register.ts` (`Register`
  interface and the registered `paths` type), with `tests/unit/text.test.ts`.
- [X] T008 Make `codebase-gen` write the `Register` augmentation into `api.ts`
  (`packages/primitives/src/gen/client.ts`, research R3), regenerate the 004 fixture's client
  (`CODEBASE_GEN_WRITE=1 … gen-check.test.ts`), and update `gen-check.test.ts` to assert the
  augmentation. The package version stays 0.1.0 here, so 004's template version test stays green;
  T040 bumps it to 0.2.0 when it releases. 004's tests must stay green.
  Done note: a module augmentation only applies when the augmented module is part of the program, so 004's misuse `tsconfig.json` maps `@codebase/web-primitives` and includes its `src/index.ts`.
- [X] T009 Write `packages/web-primitives/tests/unit/states.test.ts`, then implement
  `src/states.ts`: pending → loading; no rows or 404 → empty; 403 → no-permission; other failures
  and no answer → error (data-model.md "Screen state"); no retry on 4xx.
- [X] T010 Implement `packages/web-primitives/src/operations.ts`: the type helpers that pick list
  operations, commands and record queries out of the registered `paths`, and their input, output
  and row types (research R3). Prove them with `tests/unit/operations.test.ts` (`expectTypeOf`)
  against the 004 fixture's client.
- [X] T011 Set up the page misuse catalog: `packages/web-primitives/tests/misuse/tsconfig.json`,
  `harness.test.ts` that imports 004's `packages/primitives/tests/misuse/harness.ts` (no copy), and
  `catalog.test.ts` reading `contracts/page-misuse-catalog.md` (cases a–j) with `it.todo` for cases
  not yet written. Add `specs/004b-web-primitives/contracts/` to `scripts/sync-wsl.sh`'s includes.
  Done note: the catalog and harness suites moved into 004's `packages/primitives/tests/misuse/suites.ts` (`describeCatalog`, `describeCompleteness`), used by both catalogs; this catalog's `harness.test.ts` came with its first cases (T018).
- [X] T012 Move the build-and-type-check logic of `packages/primitives/tests/unit/declarations.test.ts`
  into a shared helper `packages/primitives/tests/declarations-helper.ts` (004's test keeps passing),
  and add `packages/web-primitives/tests/unit/declarations.test.ts` using it with app-style page code.
  Done note: the helper also builds toolkit dependencies (the design-system packages) into the scratch folder and maps them by name, so the check never reads a stale `dist/`.
  Correction note (review, 2026-12-08): T012 was first ticked with only the helper done; the web-primitives `declarations.test.ts` was missing. It now exists, builds with no client registered (it caught the `never` fallback that broke the package build) and type-checks app-style pages against the built declarations.
- [X] T013 Write the fixture test setup `packages/web-primitives/tests/fixture/render.tsx`: a
  render helper with a QueryClient (no retries), a memory router, the `PagesProvider` with a
  language, and a `fetch` stub that answers per operation path (as the shell's start-page tests
  stub `fetch`). The fixture uses 004's "notes" client (`packages/primitives/tests/fixture/web/generated/api.ts`). [Q1]

**Checkpoint**: texts, states, typing helpers, the catalog harness and the render helper work.

---

## Phase 3: User Story 1 - A list page from a list operation (Priority: P1) 🎯 MVP

**Goal**: A list page shows rows and columns from a list operation, with paging, a row action and
the four states in both languages.

**Independent Test**: quickstart V2.

- [X] T014 [P] [US1] Add `ListPage` to `packages/design-system/patterns/src/list-page.tsx` (table,
  pager, actions, `PageState` when `state` is set) with `tests/list-page.test.tsx` in both
  directions, including numbers and dates formatted per language and `null` rendered as an empty
  cell.
  Done note: built with T020 and T025 (all three patterns, 67 design-system tests). `ListPage` takes `lang` and formats values with the shared `formatValue`.
- [X] T015 [US1] Write `packages/web-primitives/tests/unit/list-page.test.tsx` against the fixture
  list page. Cover:
  - rows and the declared columns in order, labels in English and in Arabic, `dir="rtl"`;
  - empty, loading, error (with retry) and no-permission, in both languages;
  - the next page requests `offset` + `pageSize`; a page size above the operation's maximum gets
    the server's 400 and shows the error state;
  - choosing a row navigates to the detail path;
  - switching language while the page is open changes labels and direction without a new request;
  - numbers and dates per language, `null` as an empty cell.
  Correction note (review verification, 2026-12-09): at page level the tests check booleans and empty values per language (which proves the page passes its language to the pattern); number and date formatting is tested in the pattern tests (`page-state.test.tsx`, `list-page.test.tsx`), not with page data, because the fixture notes have no number or date field.
- [X] T016 [US1] Implement `defineListPage` in `packages/web-primitives/src/list-page.tsx` so that
  T015 passes (data-model.md "List page definition").
- [X] T017 [US1] Create the fixture list page
  `packages/web-primitives/tests/fixture/notes/web/pages/notes-list.tsx` (`notes.list`, path
  `/notes`, columns title and slug, row action to the detail page, a "New note" action). [Q1]
  Done note: `pageSize: 2`, so the paging test needs only three notes.
- [X] T018 [P] [US1] Write misuse cases a (`list-unknown-column.fail.ts` / `.ok.ts`) and b
  (`list-not-a-list.fail.ts` / `.ok.ts`) in `packages/web-primitives/tests/misuse/`.

**Checkpoint**: list pages work on the fixture in both languages. This is the MVP.

---

## Phase 4: User Story 2 - Wrong page compositions fail before they run (Priority: P1)

**Goal**: The catalog infrastructure and the cross-cutting case g; the other cases come with their
stories (c, d, e in US3; f in US4; h in US5; i, j in US6). T052 makes the catalog strict.

**Independent Test**: quickstart V1 for the cases present so far.

- [X] T019 [US2] Write case g (`text-missing-arabic.fail.ts` / `.ok.ts`) in
  `packages/web-primitives/tests/misuse/`, and run the catalog on Windows and Linux.

**Checkpoint**: cases a, b and g pass; the rest are pending.

---

## Phase 5: User Story 3 - A form page from a command (Priority: P1)

**Goal**: Form pages submit a command with explicitly listed fields [Q2], show server field
errors, and never submit twice.

**Independent Test**: quickstart V3.

- [X] T020 [P] [US3] Add `FormPage` to `packages/design-system/patterns/src/form-page.tsx` (one
  labelled native control per field: text, long text, number, yes/no, choice; field errors under
  their control; form-level error; one submit `Button`) with `tests/form-page.test.tsx` in both
  directions.
- [X] T021 [US3] Write `packages/web-primitives/tests/unit/form-page.test.tsx` against the fixture
  form. Cover:
  - exactly the listed fields with their controls and labels, in both languages;
  - a valid submit sends one request with the input and fixed `values`, then navigates;
  - a 400 `validation` body puts each message under its field, unmatched ones at form level, and
    keeps the values;
  - a second submit while pending sends nothing;
  - no-permission and error states keep the values, in both languages;
  - after a network failure, the error state's retry submits the kept values again;
  - the page's `notApplicable` lists `loading` and `empty` (FR-008).
- [X] T022 [US3] Implement `defineFormPage` in `packages/web-primitives/src/form-page.tsx` so that
  T021 passes (data-model.md "Form page definition").
  Done note: failure display refined beyond the task text: 400 issues under fields; 403 no-permission state; other 4xx (conflict, not found) the server message at form level with no retry; 5xx or no answer the error state with retry. A form cannot show array or object input fields (their FieldSpec is `never`): they must come from `values`.
- [X] T023 [US3] Create the fixture form page
  `packages/web-primitives/tests/fixture/notes/web/pages/new-note.tsx` (`notes.new`, path
  `/notes/new`, command `create-note`, fields title, slug, body as long text; then the detail
  page of the created note; `notApplicable` loading and empty, with reasons). [Q1]
- [X] T024 [P] [US3] Write misuse cases c (`form-unknown-field`), d (`form-not-a-command`) and e
  (`form-missing-required`), each `.fail.ts` and `.ok.ts`, in
  `packages/web-primitives/tests/misuse/`.
  Done note: final codes: c TS2353, d TS2820 (TypeScript adds a "Did you mean" hint), e TS2322 naming the missing `slug`.

---

## Phase 6: User Story 4 - A detail page with actions (Priority: P2)

**Goal**: Detail pages show one record, a not-found state, and actions that run commands and
reload the record.

**Independent Test**: quickstart V4.

- [X] T025 [P] [US4] Add `DetailPage` to `packages/design-system/patterns/src/detail-page.tsx`
  (definition list, action row of `Button`s with an optional confirmation, action error, `aside`
  area) with `tests/detail-page.test.tsx` in both directions, including per-language number and
  date formatting and `null` as an empty value.
- [X] T026 [US4] Write `packages/web-primitives/tests/unit/detail-page.test.tsx` against the
  fixture detail page. Cover: fields in both languages; 404 shows the not-found text as empty;
  "archive" asks for confirmation, then posts once and the record reloads showing archived;
  cancelling the confirmation sends nothing; a refused action shows its message and keeps the
  record; loading, error and no-permission in both languages; numbers and dates per language.
  Correction note (review verification, 2026-12-09): as for T015, number and date formatting is tested in the pattern tests; the page tests cover booleans and empty values per language.
- [X] T027 [US4] Implement `defineDetailPage` in `packages/web-primitives/src/detail-page.tsx` so
  that T026 passes (data-model.md "Detail page definition").
- [X] T028 [US4] Create the fixture detail page
  `packages/web-primitives/tests/fixture/notes/web/pages/note-detail.tsx` (`notes.detail`, path
  `/notes/:id`, query `get-note`, action `archive-note` with a confirmation, extension point
  `sidebar` with `{ note }`). [Q1]
- [X] T029 [P] [US4] Write misuse case f (`detail-unknown-action.fail.ts` / `.ok.ts`) in
  `packages/web-primitives/tests/misuse/`.
  Done note: final code TS2820.

---

## Phase 7: User Story 5 - Extend a page without editing it (Priority: P2)

**Goal**: Typed extension points and fills, in listed order, with failures contained.

**Independent Test**: quickstart V5.

- [X] T030 [US5] Write `packages/web-primitives/tests/unit/slot.test.tsx`. Cover: a fill renders
  at its point with the declared props; no fill renders nothing; two fills keep the listed order;
  a fill that throws leaves the page and other fills working.
- [X] T031 [US5] Implement the slot points and `slot` in `packages/web-primitives/src/slot.tsx` (with an
  error boundary per fill) and the `slots` support of list and detail pages, so that T030 passes.
  Done note: slot points are declared by name (`slots: ['sidebar']`) and their props come from the page kind (`{ rows }` for lists, `{ record }` for details), so the example needs no hand-written props type; `SlotProps<typeof page.slots.x>` types a fill. contracts and data-model updated.
- [X] T032 [US5] Create the fixture fill `packages/web-primitives/tests/fixture/notes/web/slots.tsx`
  (a small panel in `notes.detail.sidebar` showing the note's slug). [Q1]
- [X] T033 [P] [US5] Write misuse case h (`slot-wrong-props.fail.ts` / `.ok.ts`) in
  `packages/web-primitives/tests/misuse/`.
- [X] T034 OWNER: size checkpoint. If the logged hours for Phases 2–7 are over 5 engineer-days,
  decide whether to apply the prepared cut (research R1). Record the decision in `work-log.md`
  before Phase 8.
  Done note: owner decision on 2026-12-08: continue, no cut (confirmations and slot ordering were already built); hours are logged in T053.

---

## Phase 8: User Story 6 - Pages in a new app (Priority: P3)

**Goal**: `createWebApp` with its start-time checks, and the fixture assembled through it.

**Independent Test**: quickstart V7 (the toolkit part).

- [X] T035 [US6] Write `packages/web-primitives/tests/unit/web-app.test.tsx`. Cover: routes for
  every page; duplicate path (non-literal) fails naming both pages; a fill whose page is not
  listed fails naming the point; the fixture's three pages and fill render through the returned
  routes.
- [X] T036 [US6] Implement `createWebApp` in `packages/web-primitives/src/web-app.tsx` (literal
  duplicate-path type check, start-time checks, routes, `PagesProvider`) so that T035 passes.
  Done note: built during Phase 2, because the test render helper (T013) mounts pages through `createWebApp` routes; T034 (OWNER) had not been decided at that point.
- [X] T037 [P] [US6] Write misuse cases i (`slot-page-not-listed.startup.test.ts`) and j
  (`duplicate-path.fail.ts` / `.ok.ts` and `duplicate-path.startup.test.ts`) in
  `packages/web-primitives/tests/misuse/`.
- [X] T038 [US6] Create the fixture page list
  `packages/web-primitives/tests/fixture/notes/web/pages.ts` (the three pages and the fill). [Q1]

---

## Phase 9: Template version 3 (US6, FR-015)

**Purpose**: New apps get the web primitives and the page list, with no pages, and the
regenerated client. Do this phase in one go: never stop with a half-converted template (copy
`templates/web-business` somewhere durable first).

- [X] T039 Release the design system 0.2.0: bump the four `packages/design-system/*/package.json`
  versions, set `designSystem` in `templates/web-business/template.json`, run
  `node scripts/ds-release.ts`, and update the vendored file names in the template's
  `package.json` and `apps/web/package.json`.
  Done note: design system 0.2.0 (Button, PageState, ListPage, FormPage, DetailPage, formatValue); `ds-patterns` now peers on `ds-components`.
- [X] T040 Extend `scripts/primitives-release.ts` to release `@codebase/web-primitives` too
  (shared `scripts/pack.ts`), bump `packages/primitives/package.json` to 0.2.0 and set
  `primitives` to 0.2.0 and `webPrimitives` to 0.1.0 in `template.json`, and release primitives
  0.2.0 and web-primitives 0.1.0 into `templates/web-business/vendor/codebase/`. Update
  `packages/cli/tests/template-versions.test.ts`.
  Done note: re-run after the review fixes; final hashes in evidence row 10.
- [X] T041 Update `templates/web-business/apps/web/package.json` (the vendored web package),
  add `templates/web-business/apps/web/src/pages.ts` (empty `pages` and `slots`), and wire
  `createWebApp` and `PagesProvider` into `apps/web/src/main.tsx` next to the start page route,
  passing the shell's current language. The start page and its tests stay unchanged. Bump
  `template.json` `version` to 3.
  Done note: the start page and the pages share one language: `i18n.ts` gains a `LanguageProvider` (the start page falls back to local state when rendered alone, so its tests are unchanged). `template.json` version 3.
- [X] T042 Refresh the template: `node scripts/template-lock.ts`; regenerate
  `apps/web/src/generated/api.ts` (with the `Register` augmentation) in a fresh WSL shell with
  `pnpm gen:api` and copy it back; check a fresh shell passes `pnpm typecheck`, `pnpm lint` and
  `pnpm test`.
  Done note: a fresh shell passes typecheck (including `codebase-gen --check` with the `Register` augmentation), lint and 13 unit tests.
- [X] T043 Extend `packages/cli/tests/shell-feature.e2e.test.ts`: give the test module a list
  operation, add a list page for it in `apps/web/src/tasks/web/pages/tasks-list.tsx`, list it in
  `apps/web/src/pages.ts` (2 hand-written files, SC-004), and assert that typecheck, lint and
  tests pass.
  Done note: also `pnpm build`, and a wrong column then fails `pnpm typecheck`; the test module gains a `list-tasks` operation and a `tasks.read` permission.
- [X] T044 In WSL, run the full end-to-end suite on template version 3 (`bash scripts/sync-wsl.sh &&
  pnpm test:e2e`). Expected: 003's and 004's tests pass, and CI still runs exactly steps 0–9
  (SC-006).
  Done note: 51 of 52 passed on the first full run; the failing `vendor-tamper` test named the old design-system file and now checks every vendored package (evidence rows 16–17).

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T045 [P] SC-002 and FR-008: write `packages/web-primitives/tests/unit/pages-only.test.ts`,
  asserting that the fixture page files contain no direct request calls, no hand-written API types
  and no JSX layout markup (the slot panel is the one component), and that each page's
  `no-permission` not-applicable entry agrees with the fixture's `openapi.json` (present exactly
  when all of the page's operations have `security: []`).
  Done note: written before the review; still passing after it.
- [X] T046 [P] SC-005: run the design-system lint on the patterns and the fixture pages (a test
  in `packages/web-primitives/tests/unit/` using `@codebase/eslint-config-ds`), and assert that no
  page file sets a direction by hand.
  Done note: the lint test reads the eslint config from its source path (the toolkit root does not install the vendored package).
- [X] T047 [P] Run `node scripts/hash-shell.ts` on Windows and in WSL for template version 3, and
  record that the outputs are identical.
  Done note: 57 lines on each (template version 3); identical.
- [X] T048 [P] Update the root `README.md` (the web package, its release) and
  `templates/web-business/README.md` ("Adding a page": home locations, `pages.ts`, slots).
- [X] T049 Bootstrap evidence (FR-019, SC-008): `pnpm typecheck` and `pnpm test` on Windows and
  Linux, Semgrep with `benchmark/config/semgrep-rules.yml`, and jscpd with
  `benchmark/config/jscpd.json` on `packages/`, `templates/` and `scripts/` and on a fresh app.
  Record everything in `evidence.md`, naming any clones in generated files.
  Done note: Semgrep 0 high (1 medium, 003's open release-age question) on toolkit and fresh shell; jscpd 0 hand-written clones on the toolkit, 0 on a fresh shell (rows 15–18).
- [X] T050 Record the follow-ups in `specs/004b-web-primitives/work-log.md`:
  - 005: location checks for `web/pages/*` and `web/slots.tsx`, and the rule 8 lint on pages;
  - 006: navigation and sign-in-aware routes, and the first real pages;
  - 011: slot points and fills as graph nodes (`Slot`, `fills`).
- [X] T051 Clean up in WSL: remove every container, volume, image and scratch folder made by the
  runs (no Testcontainers reaper left); the owner's other local containers untouched.
- [X] T052 Make `packages/web-primitives/tests/misuse/catalog.test.ts` strict (no `it.todo`) and
  run the whole catalog on Windows and Linux: all 10 cases pass with their expected errors
  (SC-001). Record the final codes in contracts/page-misuse-catalog.md.
- [ ] T053 OWNER: log the hours for 004b in the effort log of `work-log.md`, and compare them with
  size M (10 days or less, SC-007).

---

## Dependencies & Execution Order

### Gates

- **T001** (OWNER, the 004 block): blocks T003–T052.
- **T034** (OWNER): size checkpoint before Phase 8.
- **T053** (OWNER): last.

### Phases

- **Phase 2** needs Phase 1 and blocks every story.
- **US1** (Phase 3) is the MVP. **US2** (Phase 4) needs US1.
- **US3** and **US4** (Phases 5 and 6) need Phase 2 only and can run in parallel with US1, apart
  from the shared patterns package (separate files) and `index.ts` exports.
- **US5** (Phase 7) needs US4 (the detail page declares the fixture's extension point).
- **US6** (Phase 8) needs US1, US3, US4 and US5 (the fixture page list holds all of them).
- **Phase 9** needs Phases 3–8 and T001.
- **Polish** comes last.

### Dependencies on later specs (→0NN)

| Spec | Takes over |
| --- | --- |
| 005 | Location checks for pages and slots; rule 8 on pages |
| 006 | Navigation, sign-in-aware routes, first real pages |
| 011 | Slots in the code graph |

## Parallel Opportunities

- **Phase 2**: T005 and T006 (design system), then T007, T009 and T010 while T008 runs.
- **Patterns**: T014, T020 and T025 are separate files and can be built together.
- **Misuse cases**: T018, T024, T029, T033 and T037 each touch their own files.
- **Polish**: T045, T046, T047 and T048.

## Implementation Strategy

### MVP first

T001 (OWNER), then Phases 1–3, then quickstart V2: a list page works on the fixture in both
languages.

### Incremental delivery

US1 → US2 → US3 → US4 → US5 → US6 → template version 3 → Polish. Each step keeps the toolkit's
tests and the misuse catalogs (004's and 004b's) green.

### Size

6.75 engineer-days planned (research R1). T034 is the checkpoint; the prepared cut moves action
confirmations and extra slot ordering to the first consumer.
