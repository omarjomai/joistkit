# Contract: `@codebase/web-primitives` API

Public signatures in outline (TypeScript-like prose, not code to copy). Home locations are inside
a module's `web/` folder in `apps/web/src/<module>/`; spec 005 turns them into checks.

| Primitive | Home location | Returns |
| --- | --- | --- |
| `defineListPage({ id, path, title, operation, rows, columns, empty, pageSize?, rowAction?, actions?, slots?, notApplicable? })` | `web/pages/<name>.tsx` | a page definition |
| `defineFormPage({ id, path, title, operation, fields, values?, submit, then, notApplicable? })` | `web/pages/<name>.tsx` | a page definition |
| `defineDetailPage({ id, path, title, operation, fields, notFound, actions?, slots?, notApplicable? })` | `web/pages/<name>.tsx` | a page definition |
| `slot(point, Component)` | `web/slots.tsx` | a slot fill |

Not primitives, also exported:
- `SlotProps<typeof page.slots.<name>>`: the props a fill of that point receives;
- `createWebApp({ pages, slots })`: start-time checks, then `{ routes }` for React Router;
- `PagesProvider` (`client`: the app's `createApiClient()`, `language`): wraps the router;
- `Register`: the interface the generated `api.ts` augments with its `paths` type;
- type `Text` (`{ en, ar }`) and type `Language` (`'en' | 'ar'`).

## Typing rules (checked by the type system)

- `operation` must be a path of the registered client with the right shape (list, command or
  record query: research R3).
- `rows`, `columns[].field`, detail `fields[].field` and form `fields` keys come from the
  operation's output or input.
- Form `fields` plus `values` must cover every required input field [Q2].
- Every Text has both `en` and `ar`.
- A fill's component props equal its point's props. Points are declared by name in a page's
  `slots` (`slots: ['sidebar']`); their props come from the page kind: `{ rows }` on list pages,
  `{ record }` on detail pages, typed from the operation.
- A form cannot show array or object input fields (their field spec is `never`); give them in
  `values`.
- Literal page paths are unique in `createWebApp` when the page list is written in place or `as
  const` (an ordinary array loses the literal types; the start check still applies).
- A list page's `rowAction` needs rows with an `id`; list pages bind only list queries whose input
  requires nothing (the page sends `limit` and `offset`); detail pages bind only record queries whose
  only required input is `id`.
- Form `values` and `fields` may hold no key the command's input lacks (also for a declared
  constant), and a `values` entry counts as supplied only when it cannot be undefined.

## Start-time checks (`createWebApp`)

- duplicate page path (non-literal): "duplicate page path /x: page a.b and page c.d";
- duplicate page id: "duplicate page id a.b: two listed pages use it (paths /x and /y)";
- a fill for a point of a page that is not listed: "slot notes.detail.sidebar: page notes.detail
  is not listed in the web app".

## Generated client change (`@codebase/primitives` 0.2.0)

`codebase-gen` appends to `api.ts`:
`declare module '@codebase/web-primitives' { interface Register { paths: paths } }`.
