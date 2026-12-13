# Data Model: Web Primitives (spec 004b)

004b stores nothing. These are the definitions it introduces, in code, and their rules.

## Text

`{ en: string; ar: string }`. Every title, label and message in a page definition is a Text
(FR-007). The built-in state texts ship with the package in both languages.

## List page definition (`defineListPage`)

| Field | Rule |
| --- | --- |
| `id` | `<module>.<page>`, kebab-case segments; names the page's extension points |
| `path` | the route, unique in the app |
| `title` | Text |
| `operation` | a list operation's path in the generated client (R3) |
| `rows` | the output field that holds the array of rows |
| `columns` | ordered list of `{ field, label }`; `field` is a key of the row type |
| `empty` | Text shown when there are no rows |
| `pageSize` | optional, default 20; sent as `limit`. Above the operation's documented maximum the server refuses it (400) and the page shows the error state |
| `rowAction` | optional; the path of a detail page to open, with the row's `id` |
| `actions` | optional; page actions, each `{ label, to }` (a path) |
| `slots` | optional; extension points (below) |
| `notApplicable` | optional; states that cannot occur, each with a reason (spec FR-008) |

## Form page definition (`defineFormPage`)

| Field | Rule |
| --- | --- |
| `id`, `path`, `title` | as above |
| `operation` | a command's path in the generated client |
| `fields` | keyed by input field; each `{ label, control? }`; every required input field must be listed or set in `values` [Q2] |
| `values` | optional fixed input values not shown on the form |
| `submit` | Text of the submit button |
| `then` | where to go after success: a path, or a function of the command's output that returns a path |
| `notApplicable` | required to include `loading` and `empty` (a form loads no data); and `no-permission` when the command is public |

`control`: `text`, `long-text`, `number`, `yes-no` or `choice` (with options), constrained by the
field's type (spec FR-018): number → `number`, boolean → `yes-no`, a fixed list of values →
`choice` with options, free text → `text` (default), `long-text` or `choice`. Lists and objects
cannot be shown (give them in `values`). A blank field is left out of the input.

## Detail page definition (`defineDetailPage`)

| Field | Rule |
| --- | --- |
| `id`, `path` (with `:id`), `title` | as above |
| `operation` | a record query's path (input has `id`, 200 body is an object) |
| `fields` | ordered list of `{ field, label }` of the record |
| `notFound` | Text for the empty state (404) |
| `actions` | optional; each `{ label, operation (a command path), input (from the record), confirm? (Text) }` |
| `slots`, `notApplicable` | as above |

## Extension point and slot fill

| Item | Rule |
| --- | --- |
| Extension point | declared by name in a page's `slots` (`['sidebar']`); its name is `<page id>.<key>`; exposed as `page.slots.<key>`; its props come from the page kind: `{ rows }` (list) or `{ record }` (detail) |
| Slot fill | `slot(point, Component)`; `Component`'s props must equal the point's `Props`; listed in the app's slot list |

## Web app (`createWebApp`)

| Field | Rule |
| --- | --- |
| `pages` | every page definition; paths unique (type level for literals, and at start) |
| `slots` | every fill; each fill's point must be a point of a listed page object, not only of a listed id (at start) |
| returns | `{ routes }` for React Router. `PagesProvider` is a separate export taking `client` (the app's `createApiClient()`) and `language`; the app also provides TanStack Query's `QueryClientProvider` |

## Screen state (per page, derived)

| State | When | Text |
| --- | --- | --- |
| loading | request pending (list, detail) | built-in |
| empty | list with 0 rows; detail 404 | the page's `empty` / `notFound` |
| no-permission | 403 `forbidden` | built-in |
| error | any other failure, or no answer | built-in, with retry |

Not applicable by page kind (spec FR-008): form pages always record `loading` and `empty`; any page
whose operations are all public records `no-permission`. A test compares each page's
`no-permission` entry with the API description (`security: []` means public).
