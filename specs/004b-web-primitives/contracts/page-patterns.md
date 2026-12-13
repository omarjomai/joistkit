# Contract: Page patterns (`@codebase/ds-patterns` 0.2.0) and `Button` (`@codebase/ds-components` 0.2.0)

Plain props, no API calls (spec FR-011). Texts arrive already in the current language. Every
pattern renders inside `SimplePage`'s layout, uses tokens only and logical directions, and passes
the design-system lint (FR-010).

| Pattern | Props (outline) | Renders |
| --- | --- | --- |
| `PageState` | `state` (`loading`, `empty`, `error`, `no-permission`), `message`, `retry?` (label and callback) | one panel with `role="status"` and `data-state` |
| `ListPage` | `title`, `lang`, `actions?`, `columns` (`{ key, label }`), `rows` (records), `state?`, `onRowSelect?`, `openRowLabel?` (name of a row button whose first cell is empty), `pager?` (previous and next: label, disabled, callback), `aside?` (slot fills) | a table with a header row, or `PageState`; the pager also shows with the empty state (a page past the end); `aside` only with the rows |
| `FormPage` | `title`, `fields` (`{ name, label, control, value, error?, options? }`), `formError?`, `submitLabel`, `pending`, `onChange`, `onSubmit`, `state?` | a form with one labelled control per field, its error under it, and one submit button |
| `DetailPage` | `title`, `lang`, `fields` (`{ label, value }`), `actions?` (`{ key, label, onSelect, tone?, disabled? }`), `confirmation?` (`{ message, confirmLabel, cancelLabel, onConfirm, onCancel, actionKey }`), `state?`, `actionError?`, `aside?` (slot fills) | a definition list and an action row, or `PageState`. While `confirmation` is set, a question replaces the action row: focus moves to Cancel, Escape cancels, and focus returns to the action's button when it closes |
| `Button` | `tone` (`primary`, `secondary`, `danger`), `disabled?`, `type?`, children | a button |

Values: numbers and dates are formatted with the current language's conventions (`Intl`, from the
`lang` the caller passes); a calendar date (`YYYY-MM-DD`) shows the same day in every time zone; a
date-time is formatted only when it carries its time zone, so other text is shown as sent; `null`
and missing values render as an empty cell, never the text "null". Each value is isolated for
bidirectional text (`<bdi>`), so Latin text and numbers keep their order in right-to-left pages.

State precedence: when `state` is set, the pattern shows `PageState` instead of its content
(the form keeps its values and shows the state above them).
