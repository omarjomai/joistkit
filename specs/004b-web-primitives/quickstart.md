# Quickstart: validating spec 004b

Run these after implementation. Implementation is blocked until 004 is Done (owner task T062) or
the owner records an exception (spec "Dependency Status").

**Prerequisites**: as in specs 003 and 004 (Node.js 24, pnpm 12.8.1; WSL Ubuntu with Docker for
the end-to-end steps, run in the synced copy `~/codebase-kit`).

**V1 – Page misuse catalog (US2, FR-016, SC-001)**: `pnpm test` on Windows and in WSL. Every
`*.fail.ts` fails only on its marked lines with its expected code; every `*.ok.ts` passes; start-up
cases i and j report their messages.

**V2 – List page (US1)**: `pnpm test` runs the fixture list page tests. Expected: rows and columns
in both languages; empty, loading, error and no-permission states in both languages; the next page
requests the next rows; choosing a row opens the detail path.

**V3 – Form page (US3)**: the fixture "new note" page. Expected: exactly the listed fields with
fitting controls; a valid submit sends one request and goes to the declared place; server field
errors appear next to their fields and the values stay; a second submit while pending sends
nothing; no-permission and error states in both languages.

**V4 – Detail page and actions (US4)**: the fixture note page. Expected: fields shown; a missing
note shows the not-found message; "archive" runs the command and the record reloads; a refused
action shows its message and keeps the record.

**V5 – Slots (US5)**: the fixture sidebar fill appears with the note; without the fill the page is
unchanged; two fills keep their listed order; a failing fill leaves the page working.

**V6 – Patterns and lint (FR-010, SC-005)**: pattern tests in both languages; the design-system
lint passes on the patterns and the example pages; no hard-coded direction.

**V7 – A new app (US6, FR-015, SC-004, SC-006)**: generate an app; 003's and 004's end-to-end
suites pass; the extended `shell-feature` test adds a list page for its new module's list
operation, lists it in `apps/web/src/pages.ts` (2 hand-written files), and the checks pass.

**V8 – Bootstrap evidence (FR-019, SC-008)**: typecheck, tests, Semgrep (spec 002's rules) and
jscpd on the toolkit and on a fresh app: 0 high findings and 0 hand-written clones.

Record each command, its exit status and the date in `specs/004b-web-primitives/evidence.md`.
