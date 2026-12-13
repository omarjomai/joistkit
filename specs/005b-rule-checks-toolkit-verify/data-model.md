# Data Model: 005b

This file lists only what 005b changes or adds. Everything else is as 005 defines it in
`specs/005-architecture-checks-verify/data-model.md`.

## Check list (`codebase.checks.json`, schema 1)

| Field | Change |
| --- | --- |
| `kind` | `"app"` or `"toolkit"`. Any other value is an invalid list. |
| `templateVersion` | Required when `kind` is `app`, and refused below 4. Absent when `kind` is `toolkit`: verify reads `version` from `templates/web-business/template.json`. |
| `profile` | For a toolkit list, the profile the end-to-end suite generates (`web-business`). |
| `checks[].rules` | Holds rule numbers and the label `locations`. A label that a check names gets a row in the report (see below). |
| `checks[].report.coverage` | New, optional, only with format `vitest`: `true` switches on seeded coverage for that entry. The tag format is fixed in verify, not configured: `[rule N]` in a test title stands for rule N, and `[<label>]` for a non-numbered label that the entry's `rules` names (`[locations]`). Other bracketed text is ignored. Any value other than `true` is an invalid list. |
| `ruleInfo.<rule>` | Rule 4 gains a part, `"static guard"`, and a note (its limits), as rule 3 has the part `"type level"` [E16]. Rule 8's note changes to its written limits. |
| `notBuilt` | Template version 5: rule 2 (011), rule 3 part "graph half" (011), rule 4 part "isolation test" (006), rule 12 (010). The entry `{ "rule": "4", "part": "isolation test", "spec": "006" }` replaces version 4's rule 4 entry (spec 005b); the rule 11 and `locations` entries are removed. The toolkit list has the same four entries. |

**Validation added:**
- A toolkit list must not contain `templateVersion`.
- An app list must contain it. Version 4 app lists (17 entries) stay valid (FR-016).
- `coverage` is allowed only on a `vitest` entry, and only as `true`.

## Exception entry (FR-003)

An exception is a lint config block made by `arch.exception({ rule, files, reason })`:

| Field | Rule |
| --- | --- |
| `rule` | A rule id that the app's lint knows (`arch/tenant-access`, `ds/no-text-direction`, …). It must not be empty. |
| `files` | A non-empty list of globs relative to the app root. The unit is a file: there is no line-level exception. |
| `reason` | Text that is not empty. It becomes the block's `name` (`exception: <reason>`). |

The helper throws when any field is missing. ESLint's output does not carry configuration, so the
report does not list exceptions.

A block written by hand in the app's root lint configuration file that sets a rule to off or to a
warning is a `silencing` finding of `arch/no-silencing` (FR-003; research E3), so an exception
cannot be written without its reason.

## Tenant-scoped table (rule 4)

This is learned from types, never listed by hand. Its source is an export of
`apps/api/src/<module>/server/schema.ts` whose type is an entity (`type: 'entity'`) with a literal
`tenant: true`. The table is the entity's `table` property. The schema-file and module-folder
patterns are constants in the rule (the homes of the location table below), not rule options.

- A column read (`note.table.title`) is allowed.
- Using the table value whole anywhere is a finding.

## Declared invariant (rule 11)

| Kind | Declared by | Exists when the migrated database has |
| --- | --- | --- |
| `table` | an entity | the table |
| `column` | a field | the column |
| `required` | `.notNull()` | NOT NULL that is validated (on PostgreSQL 17: `attnotnull`) |
| `organization` | a tenant entity's `organization_id` | NOT NULL on it |
| `unique` | `.unique()` | a validated unique constraint, or a total, valid unique index on plain columns |
| `reference` | `.references()` | a validated foreign key with the same columns and target |
| `primary-key` | `id` | the primary key |
| `migration` | (any) | every migration applies to an empty database |
| `drift` | (part B) | `db:generate` would write nothing |

## Finding of the constraints program

This is 005's common finding `{ rule: "11", code, file, line, message, failing: true }`:
- `code` is `rule-11/<kind>`.
- `file` is the entity's home file. For `migration` it is the migration file. For `drift` it is
  `apps/api/drizzle/meta/_journal.json`.
- `line` is the line of the field's key in the entity's `defineEntity` call (for a `table` or
  `primary-key` finding, the call itself), or the line of the failing statement.
- `message` names the entity and the field where the finding concerns one; otherwise the table, and
  the migration file where there is one (FR-007):

| Kind | The message names |
| --- | --- |
| `column`, `required`, `organization`, `unique`, `reference` | `<module>.<name>`, the field, the column and the table |
| `table`, `primary-key` | `<module>.<name>` and the table |
| `migration` | the migration file and the failing statement's line, and the table when the statement names one |
| `drift` | the statement `db:generate` would write, which names the table |

When the program cannot run, it writes `error` and no findings, and exits 2. Reasons include:
- the app is not built (`<api-folder>/dist/app.js` is missing);
- the build is **stale**: the newest `.ts` file under `<api-folder>/src`, excluding
  `<api-folder>/src/generated/**`, is newer than the newest `.js` file under `<api-folder>/dist`
  (modification times; `pnpm gen:api` rewrites the generated files after the build, research E7);
- PGlite is missing;
- the journal or a snapshot cannot be read.

A missing or stale build is never "passed" (spec Edge Cases).

## Home location (FR-010)

| Primitive | Home (relative to `apps/api/src` or `apps/web/src`) |
| --- | --- |
| `defineApp` | `app.ts` (API) |
| `defineModule` | `<module>/server/module.ts` |
| `defineEntity` | `<module>/server/schema.ts` |
| `defineOperation` | `<module>/server/operations/<name>.ts` |
| `can` | `<module>/server/policies.ts` |
| `defineEvent`, `on` | `<module>/server/events.ts` |
| `defineJob` | `<module>/server/jobs/<name>.ts` |
| `defineListPage`, `defineFormPage`, `defineDetailPage` | `<module>/web/pages/<name>.tsx` |
| `slot` | `<module>/web/slots.tsx` or `slots.ts` |

A primitive is recognised by its import from `@codebase/primitives` or `@codebase/web-primitives`,
renamed imports included. A use outside its home is one `locations` finding that names the
primitive, the file and the home.

## Report rows (format v1, unchanged schema)

Rows come in this order:
1. Rules 1 to 12, with rules 3 and 4 in two parts each: rule 3 "type level" (checked) and "graph
   half" (not built yet, 011), as in 005; rule 4 "static guard" (checked) and "isolation test" (not
   built yet, 006) [E16].
2. Then one row per label outside the twelve rules that an entry's `rules` names (`locations`).
3. Then the not-built labels.

A checked label's row follows the same rule as a numbered row. A part row that is not built yet
reads "not built yet" with its spec, and the checked part's result never stands for it.

**The row rule** (005's, plus owner answer OQ1 a, research E15, and the second analysis's finding
H2). It is the one rule for every checked row, the seeded-coverage rows of the toolkit included
(research E11 and E15, FR-019 and `contracts/toolkit-verify.md` point here). Checked in this order:
1. **failed**: one of the row's checks has a failing finding for this label. For an entry with
   seeded coverage (`coverage: true`) that is a failing test tagged for the label, or: the entry
   passed and no test tagged for the label ran (a claimed rule that no test covers).
2. **could not run**:
   - one of its checks could not run or did not run; or
   - one of its checks has a finding that means it could not check a file: code `eslint/fatal` (a
     parse error) or `suite-failed` (a test file that failed to load). Such a finding makes
     **every** row that check decides "could not run", the seeded-coverage rows included, because
     the titles and tags in a file that failed to load cannot be read; or
   - for an entry with seeded coverage: the entry did not pass and no test tagged for the label ran.
3. **passed**: otherwise. For an entry with seeded coverage: at least one test tagged for the label
   ran, and all of them passed. A failing finding for another label does not change this row: the
   check still checked this label on every file it read. An untagged failing test fails the entry
   and the overall result, not a row.

**Two checks for one label** (toolkit rows 8, 9 and 10: the direct check and the seeded tests). The
same order applied to both gives the worse of the two results: failed, then could not run, then
passed. So a `suite-failed` finding in `e2e` makes rows 8, 9 and 10 "could not run" unless their
direct check failed. The row's `checks` lists both ids. Its `note` lists the tagged test titles.

## Toolkit target

| Report key | Toolkit value |
| --- | --- |
| `target.kind` | `toolkit` |
| `target.name` | root `package.json` `name` (`codebase-toolkit`) |
| `target.profile` | the list's `profile` |
| `versions.template` | `templates/web-business/template.json` `version` |
| `versions.toolkit` | as for apps |
| `fingerprint` | over the WSL copy, by the root `.gitignore`, as for apps [E10] |
