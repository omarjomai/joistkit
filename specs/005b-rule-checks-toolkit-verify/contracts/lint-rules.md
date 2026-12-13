# Contract: lint rules added by 005b

Every rule below is an error. No rule can be switched off inline: `noInlineConfig` is on, and
`arch/no-silencing` fails on the comment. An exception is a config block made by
`arch.exception(...)` (data-model.md); a block written by hand fails (below).

## `@codebase/checks/eslint` 0.2.0 (namespace `arch`)

| Rule | `docs.codebaseRule` | Files | Reports |
| --- | --- | --- | --- |
| `arch/tenant-access` | `4` (the row "4 (static guard)", research E16) | `apps/api/src/**/*.ts` except `generated/**`, `apps/api/test/**`, `apps/api/src/*/tests/**`; typed (`projectService`) | see below |
| `arch/primitive-location` | `locations` | every script file under `apps/api/src` and `apps/web/src`, except generated folders and test folders | a primitive outside its home (data-model.md), naming the primitive, the file and the home |
| `arch/no-silencing` | `silencing` | as in 005, plus `apps/web/src/**/*.css` (`language: 'css/css'`) | in style sheets: every `eslint-…` directive comment. In the app's root `eslint.config.*`: an exception block written by hand (below) |

**`arch/no-silencing` on the lint configuration** (FR-003; research E3). In the app's root
`eslint.config.*` file, an object literal whose `rules` sets a rule to `"off"`, `0`, `"warn"` or `1`
(alone or as the first item of an array) is a finding at that line: "write an exception with
arch.exception({ rule, files, reason })". Blocks returned by `arch.exception(...)`, `ds.scoped(...)`
and `ds.tokenFiles(...)` are not in the file's text and pass. An empty reason makes
`arch.exception` throw, so the configuration does not load and the lint entry could not run. Not
seen (written limits): a block imported from another file, and the global ignores.

**Other rules in the typed block.** The same block also sets `@typescript-eslint/no-unsafe-assignment`,
`-argument`, `-member-access`, `-call` and `-return` to error. These five are the only rules outside
`arch/*` that the plugin sets. A unit test pins exactly these five.

**`arch/tenant-access` has no options.** The schema file (`<module>/server/schema.ts`) and the
module folder (`apps/api/src/<module>/`) are constants in the rule, the same homes that
`arch/primitive-location` enforces.

**What `arch/tenant-access` reports.** Every message starts with `rule 4:`. The message ids are:

| Message id | What it reports |
| --- | --- |
| `tenant` | A tenant table used as a whole value: passed, assigned, destructured, spread, returned, or interpolated into `sql`. A column read passes. |
| `unknown` | A table-typed value that cannot be shown to be a non-tenant table (typed `PgTable`, `any`, `unknown` or `never`, or a column's `.table`). |
| `created` | A table returned by a call that did not derive it from a table argument (`pgTable(...)` outside `defineEntity`). |
| `sqlName` | A string or template text that names a tenant table (`<module>_<entity>`, any letter case). Import paths are excepted. |
| `sqlBracket` | A `sql` template whose fixed text closes a bracket it did not open. |
| `sqlDynamic` | `sql.raw(...)`, `sql.identifier(...)` or `<db>.execute(<text>)` whose text is not one string literal. |
| `ownConnection` | Module server code importing a value from `pg`, `postgres`, `drizzle-orm/node-postgres`, `drizzle-orm/postgres-js` or the app's db file. |
| `canary` | On a `server/schema.ts`, an entity whose tenant flag, module or name is not a literal in its type, or whose table type cannot be classified. |

**Known limits** (written in the README and in the report's rule 4 note):
- A table laundered through `unknown` and a cast is not seen.
- SQL text built at run time outside `sql.raw`, `sql.identifier` and `execute` is not seen.
- Code outside `apps/api/src` is not checked.

**`exception({ rule, files, reason })`.** It returns
`{ name: 'exception: <reason>', files, rules: { [rule]: 'off' } }`. It throws on an empty `rule`, an
empty `files` list or an empty `reason`.

## `@codebase/eslint-config-ds` 0.3.0 (namespace `ds`)

**Default export:** `{ plugin, configs, scoped, tokenFiles }`. It is an object, not a list, and
calling `.map` on it throws.

**`configs`:**
- `scripts`: for `**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}`.
- `styles`: for `**/*.css`, with `language: 'css/css'` and tolerant parsing.
- Both set the five rules below to error.

**`scoped(root, { ignores })`** limits both configs to one folder.

**`tokenFiles(files)`** switches `no-hex-color`, `no-color-function` and `no-arbitrary-value` off
for token definition files.

**Peer:** `eslint ^10.0.0`. **Dependency:** `@eslint/css` 2.0.1.

The rule label in the report is 8, through the lint entry's `ruleMap` (`ds/`). Version 4 apps keep
design-system lint 0.2.0, whose `ds/…` id is only in the message; the eslint adapter's
message-prefix branch stays for them, pinned by a unit test.

| Rule | Catches, in class names, strings, style objects and style sheets |
| --- | --- |
| `ds/no-hex-color` | `#` plus 3, 4, 6 or 8 hex digits. Id selectors, `url(...)` and `content` strings pass. |
| `ds/no-arbitrary-value` | `-[...]`, `/[...]`, arbitrary variants and properties, `(--var)`, also in `@apply`. In style objects and style sheets, every length other than 0 and 1px. Unit-less properties (React's list), `%`, viewport units, `fr`, angles and times pass. |
| `ds/no-physical-direction` | `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `scroll-m/p l/r-`, `text-left/right`, `float-`, `clear-`, `border-l/r`, `rounded-l/r/tl/tr/bl/br`. The physical properties, including corners. The values `left` and `right` of `text-align`, `text-align-last`, `float`, `clear` and `justify-content/items/self`. Style objects are found directly, through a style map member and through a conditional. |
| `ds/no-color-function` | `rgb`, `rgba`, `hsl`, `hsla`, `hwb`, `lab`, `lch`, `oklab`, `oklch`, `color`, `device-cmyk`. `color-mix(...)` over tokens passes. |
| `ds/no-text-direction` | A JSX `dir` attribute other than `"auto"`, an assignment to `.dir`, `setAttribute('dir', …)`, a string that is exactly `rtl` or `ltr`, `rtl:` or `ltr:` variants, the `direction` property, and `[dir]` and `:dir()` selectors. |

**Not covered** (written limits):
- Named colors.
- `apps/web/index.html`.
- Preprocessor sheets.
- Files outside `apps/web/src`.
- Test files under web source.
- Style objects reached through `createElement` props, `useMemo`, functions or other prop names.
- Lengths and bare `left`/`right` in CSS text inside script strings.
- Four-value shorthands.
- Physical utilities that are not in the list above.

**False positives with no inline escape** (README): `"Order #1234"`, `href="#add"`, a prop or
field named `dir`, prose with `rgb(` or `[word:word]`.

**First cut, only if the size checkpoint says so** (cut 1; the checkpoint comes before this plugin
is built): `no-color-function` and `no-text-direction` stay written but are left off in `configs`,
their seeds are dropped, and the owner edits FR-004.
