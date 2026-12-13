# Contract: Page misuse catalog (spec FR-016, SC-001)

Files in `packages/web-primitives/tests/misuse/`, with 004's conventions: `*.fail.ts` with
`// expect-error TS<code>: <fragment>` on the line before the misuse, a correct twin `*.ok.ts`,
and `*.startup.test.ts` for start-up cases. The harness is 004's (`packages/primitives/tests/misuse/harness.ts`),
imported, not copied. Cases run against the generated client of 004's "notes" fixture.

| Case | Misuse | Caught by | Expected |
| --- | --- | --- | --- |
| a | list column names a field the rows do not have | types | TS2322 `Type '"secret"' is not assignable to type` (`list-unknown-column`) |
| b | list page bound to an operation that is not a list query | types | TS2322 `Type '"/api/notes/get-note"' is not assignable to type '"/api/notes/list-notes"'` (`list-not-a-list`) |
| c | form field or fixed value names a field the command's input does not have, also in a declared constant; a field spec with an unknown key (a misspelled `control`) | types | TS2322 `is not assignable to type 'never'` (`form-unknown-field`, four forms) |
| d | form page bound to an operation that is not a command | types | TS2820 `is not assignable to type 'CommandPath'` (`form-not-a-command`) |
| e | form leaves out a required input field without a definite fixed value (missing, undefined, or optional in `values`) | types | TS2322 `Property 'slug' is missing` (`form-missing-required`, three forms) |
| f | detail action names an operation the client does not have | types | TS2820 (`detail-unknown-action`) |
| g | a Text missing `ar` (or `en`) | types | TS2741 `Property 'ar' is missing` (`text-missing-arabic`) |
| h | slot fill whose component props do not match the point | types | TS2345 (`slot-wrong-props`) |
| i | slot fill for a point of a page the web app does not list (an undeclared point cannot be written: fills name points by reference) | start | "slot notes.detail.sidebar: page notes.detail is not listed in the web app" (`slot-page-not-listed`) |
| j | two pages with the same path | types (literal paths, list written in place), and start | TS2322 naming `'duplicate page path': "/notes"` / "duplicate page path /notes: page notes.list and page notes.archived" (`duplicate-path`) |

The codes above are the final ones (T052); the file stem of each case is in brackets. Each
`.fail.ts` must have exactly its marked errors and each `.ok.ts` none.
