# Research: Remaining Rule Checks and Verify on the Toolkit (spec 005b)

**Date**: 2026-12-10 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

No new research was run for 005b: no agent, no probe, no install. The research for these checks
was done for spec 005 on 2026-12-09, before the split. It lives in
`specs/005-architecture-checks-verify/`:
- `research.md`: sections R2 (lint plugin, home locations), R3 (rule 4), R4 (rule 8), R6 (rule 11)
  and R8 (toolkit verify).
- `research-raw.json`: the full reports.
- `prototypes/`: the prototypes, under `rule4/`, `rule8/`, `rule11/`, `lint-plugin/` and
  `toolkit-verify/`.

Two research files that 005's `prototypes/` does not hold, the typed rule `typed4.js` (rule 4) and
the 107-case matrix `cases.mjs` (rule 8), were saved unchanged on 2026-12-10 into this spec's
`prototypes/` folder (see its README for the sources and hashes).

That research was written before 005 was built. This file does three things:
1. Compares the research with what 005 actually shipped (as read from the repository on
   2026-12-10).
2. Records the plan's decisions (**E1** to **E16**) for 005b.
3. Records the owner's answers to the open questions (section 4, answered on 2026-12-10).

**Markers**
- **[UNPROBED]** marks a design point that neither the research nor 005 ran. A task must prove it
  before work builds on it.
- "Read" means the point was confirmed by reading the shipped code.

**Trust**
- Only the rule 8 research report had an independent review.
- The rule 4, rule 11, lint-plugin and toolkit-verify reports are each one agent's work.
- Every effort figure is an estimate. None is measured.

## 1. What 005 shipped (read, 2026-12-10)

### The vendored check package

`packages/checks` is released as `@codebase/checks` 0.1.0 and vendored as
`vendor/codebase/codebase-checks-0.1.0.tgz`. It has two parts.

**The lint plugin** (`@codebase/checks/eslint`):
- Namespace `arch`.
- Rules: `no-direct-request`, `no-handwritten-route`, `no-page-types`, `page-content` and
  `no-silencing`.
- Each rule gives its architecture rule in its metadata as `docs.codebaseRule` (`'5'`, `'6'`,
  `'silencing'`).
- `configs.recommended` is a list of blocks. Each block has its own `files`, and the first block
  sets `linterOptions.noInlineConfig: true`.

**The command** `codebase-check <program> [args] [--report <file>]`:
- Programs: `app-loads`, `boundaries`, `duplication`, `security` and `silencing`.
- Exit status: 0 when clean, 1 when a finding fails, 2 when the program could not run.
- `--report` writes the common findings file `{ findings[], error? }`.
- It runs from the app root. `app-loads` loads `apps/api/dist` from there, with no dependency in
  `apps/api`.

### The `codebase verify` command

The command is in `packages/cli/src` (`verify.ts`, `check-list.ts`, `run-checks.ts`,
`findings.ts`, `report.ts`, `fingerprint.ts`).

**How it reads the check list:**
- It accepts only `"kind": "app"`. Any other kind is refused as an invalid list.
- It refuses template versions below 4 (`MIN_TEMPLATE_VERSION = 4`).
- An entry's `rules` may hold labels that are not rule numbers.

**The adapters:** tsc, eslint (`json-with-metadata`), vitest, playwright, findings and exit.

**How the eslint adapter labels a finding:**
- It reads the rule number from `docs.codebaseRule`.
- Otherwise it uses the entry's `ruleMap`. The template maps `ds/` to rule 8.
- With design-system 0.2.0, the `ds/…` id comes from the message prefix, because those rules are
  `no-restricted-syntax` selectors.

**The rules table** (`report.ts`, `ruleRows`):
- It has one row per rule 1 to 12.
- It gives a row to a label that is not a number (such as `locations`) **only when the label is in
  `notBuilt`**. A checked label gets no row.

**The fingerprint:**
- One sha256 line per file that the root `.gitignore` does not ignore. `.git/` and `.codebase/` are
  always left out.
- There is no scope option.

**The vitest adapter** has no notion of seeded coverage or of rule tags in test titles.

### Template version 4 (`templates/web-business`)

**The check list** `codebase.checks.json` has 17 entries:

| Step | Entry |
| --- | --- |
| 1 | install |
| 2 | build-contracts |
| 3 | typecheck-api |
| 4 | app-loads |
| 5 | generated-current |
| 6 | typecheck-web |
| 7 | lint (rules 5, 6, 8) |
| 8 | boundaries |
| 9 | duplication |
| 10 | security |
| 11 | silencing |
| 12 | unit-tests |
| 13 | image |
| 14 | up |
| 15 | healthy |
| 16 | e2e |
| 17 | down |

`notBuilt` holds:
- rule 2 (spec 011)
- rule 3, graph half (spec 011)
- rule 4 (spec 005b)
- rule 11 (spec 005b)
- rule 12 (spec 010)
- `locations` (spec 005b)

`ruleInfo.8` carries the note "known gaps … closed by spec 005b".

**`eslint.config.js`:**
- `tseslint.configs.recommended`.
- Then `ds.map(config => ({ ...config, files: ['apps/web/src/**/*.{ts,tsx}'] }))`: the design-system
  lint 0.2.0 is an array, applied to `.ts` and `.tsx` only.
- Then `arch.configs.recommended`.
- Exceptions are "a config block in this file … with a comment that says why".

**The lint command** is `pnpm exec eslint .` without `--max-warnings 0` (005 decision D14). An
inline disable comment fails because `arch/no-silencing` reports it as an error.

**`apps/api/package.json`:**
- drizzle-orm 0.45.4 and drizzle-kit 0.31.11.
- No PGlite.
- No dependency on `@codebase/checks`.

**Pins:**
- `compose.yaml` pins `postgres:17-alpine`.
- `template.json`: version 4, designSystem 0.2.0, primitives 0.2.0, webPrimitives 0.1.0, checks
  0.1.0.

### The security and duplication programs

`codebase-check security`:
- Reads the fixed path `config/semgrep-rules.yml`.
- Reads its version pin from `codebase.checks.json` `tools.semgrep`.

`codebase-check duplication` reads `.jscpd.json` in the folder it runs in.

### The design-system lint

`@codebase/eslint-config-ds` is version 0.2.0:
- Its default export is a list of configs.
- Its peer range is `^9.0.0 || ^10.0.0`.
- It has no dependency.

### The toolkit root

It has none of these:
- `codebase.checks.json`
- `eslint.config.js`
- `.jscpd.json`
- `.semgrepignore`
- jscpd or PGlite as a dependency

The root `.gitignore` ignores `node_modules/`, `dist/`, `*.tsbuildinfo`, `*.log`, `.env*`,
`test-results/`, `playwright-report/` and `coverage/`. It does not ignore `benchmark/`, `specs/` or
`.codebase/` (verify always leaves `.codebase/` out).

`scripts/sync-wsl.sh` copies the toolkit to `~/codebase-kit` with `--delete`. It has no exclude for
`.codebase/`.

### The end-to-end tests

The seeded tests are named by case id (for example `r5-request: …`). No test title carries a
`[rule N]` tag.

## 2. Research against the shipped code: what changes

| Research said | Shipped 005 | 005b follows |
| --- | --- | --- |
| R3: rule id `codebase/rule-4-tenant-access`; rule number in `docs.archRule` | Namespace `arch`, metadata `docs.codebaseRule` | `arch/tenant-access` with `codebaseRule: '4'` (E2) |
| R3, R4: lint script `eslint . --max-warnings 0`, so that disable comments fail | No `--max-warnings 0` (D14); `arch/no-silencing` reports comments as errors | Keep D14; extend `arch/no-silencing` to style sheets (E5) |
| R3: exceptions as an `exceptions` list in the check configuration, which verify lists in the report | Config blocks in `eslint.config.js` with a comment; nothing in the report | Config blocks made by a helper that requires a reason (E3); not listed in the report |
| R6: check package as a devDependency of `apps/api` too; command `pnpm --filter @app/api check:constraints --json`; result read from stdout | Check programs run from the root and write the common findings file; `app-loads` reaches `apps/api/dist` from the root | `pnpm exec codebase-check constraints apps/api` with `--report {report}` (E7); packaging [UNPROBED] |
| R6: optional list of PostgreSQL extensions in the check configuration | Not in the list format | Not added: no module needs one yet (E7) |
| R8: `"target": "toolkit"` field; a fingerprint scope list in the check list | The list has `kind`, and only `app` is accepted; the fingerprint follows `.gitignore` only | `kind: "toolkit"`; template version read from `template.json`; the fingerprint is the synced copy's (E8, E10) |
| R8: jscpd 5.4.0 at the toolkit root | jscpd 5.4.3 (decision D4) | jscpd 5.4.3 (E9) |
| R8: Semgrep as a direct command with its own adapter in verify | The Semgrep JSON is read only inside `codebase-check security`, from a fixed rules path | Reuse the program with a new `--rules <file>` argument (E9) |
| R8: `[rule N]` tags in end-to-end test titles | No tags | Tags added to the seeded tests (E11) |
| R4: template block for every script extension | `{ts,tsx}` only | All eight extensions (E4) |
| R2: `arch/primitive-location`, rule number `"locations"` | No location rule; `locations` is in `notBuilt` | Add the rule; the report gives a row to checked labels (E6, E12) |

## 3. Plan decisions (2026-12-10)

Each decision below is the plan's, not a research finding. The owner may overrule any of them.

### E1. Releases

Four release units:

| Unit | Version | What it carries |
| --- | --- | --- |
| `@codebase/checks` | 0.2.0 | The rule 4 and location lint rules; silencing in style sheets and in exception blocks written by hand; the `exception` helper; the `constraints` program; the `--rules` argument of `security` |
| Design system (all four packages) | 0.3.0 | The rule 8 plugin, as owner answer 4a |
| `@codebase/primitives` 0.2.0 and `@codebase/web-primitives` 0.1.0 | unchanged | |
| Template | version 5 | The new versions above, PGlite 0.4.6 in `apps/api`, and 18 check-list entries |

- **Rationale**: spec FR-005 and FR-016. Spec 004's packages stay untouched (research R3 and R6).
- **Version floor**: `MIN_TEMPLATE_VERSION` stays 4, so verify still runs on version 4 apps with
  their own list (FR-016).

### E2. Rule 4: a typed lint rule

- **Rule**: `arch/tenant-access` (`docs.codebaseRule: '4'`), ported from the 171-line prototype
  `typed4.js`, saved in this spec's `prototypes/rule4/`.
- **No rule options.** The schema file (`<module>/server/schema.ts`) and the module folder
  (`apps/api/src/<module>/`) are constants in the rule. They are the same homes that
  `arch/primitive-location` enforces (E6), and no second value exists (constitution VIII,
  analysis finding C1).
- **What it reports** (as research R3 lists them):
  - `tenant`: a tenant table passed, assigned or returned whole.
  - `unknown`: a table-typed value the rule cannot classify (it fails closed).
  - `created`: a table created outside `defineEntity`.
  - `sqlName`: a tenant table name inside a string.
  - `sqlBracket`: a `sql` template that closes a bracket it did not open.
  - `sqlDynamic`: SQL text built at run time.
  - `ownConnection`: module code opening its own database connection.
  - `canary`: an entity whose type the rule cannot read.
- **Where it applies**: one block in `configs.recommended` for `apps/api/src/**/*.ts` with
  `parserOptions.projectService: true`. It leaves out `apps/api/src/generated/**` and the test
  folders (`apps/api/test/**`, `apps/api/src/*/tests/**`).
- **Same block**: the same block switches on typescript-eslint's five `no-unsafe-*` rules (FR-002,
  owner answer). Two settled points:
  - The plugin sets core or typescript-eslint rules here for the first time.
  - 005's unit test "no config of the plugin sets a core rule" changes to allow exactly these five,
    by name.
- **Order**: typed lint needs `packages/contracts` built (probed in research R3). The lint entry
  already needs `build-contracts`.
- **Tests beside source**: 005 decision D17 says such a test is not exempt. That is unchanged.
- **Two open points from R3, decided the strict way**:
  - Metadata helpers on a tenant table (`getTableColumns(note.table)`) are reported.
  - `sqlName` reads every string literal in API source.
  - Either false positive is handled by an exception entry (E3).
- **Rationale**: research R3. 47 of 48 planted raw accesses were caught and 0 of 8 legitimate uses
  were flagged, with the same result on Windows and Linux.
- **Limits** (owner answer, FR-001 and the spec's Edge Cases): a table laundered through `unknown`
  and a cast, and SQL text built at run time, are not seen. They are stated in the README and in the
  rule 4 (static guard) row of the report, through `ruleInfo.4.note`.
- **Rule 4 in two parts** (E16): this rule is rule 4's static guard. The isolation test is spec
  006's and stays "not built yet" in the report.
- **[UNPROBED]** The rule inside the packed `@codebase/checks` tarball, typed through the app's
  `projectService` from the vendored path. The prototype ran as a local plugin file.

### E3. Exceptions (FR-003)

- **What 005 does**: an exception is a config block in `eslint.config.js` that switches a named rule
  off for named files.
- **What 005b adds**: one helper, `arch.exception({ rule, files, reason })`. It returns the block
  `{ name: 'exception: <reason>', files, rules: { [rule]: 'off' } }` and throws when `reason` is
  empty or `files` is empty. The template's README and comment say to write exceptions with it.
- **Where it is used**: the template's one standing exception, `apps/web/src/i18n.ts` for
  `ds/no-text-direction`, uses it.
- **A block written by hand fails** (second analysis, finding M4). FR-003 says an exception MUST
  carry a reason, so the helper must be the only way to write one. `arch/no-silencing` gains a
  branch for the app's root lint configuration file (`eslint.config.*`, which the plugin's
  `no-silencing` block already covers, as 005's plugin test pins):
  - an object literal in that file whose `rules` sets a rule to `"off"`, `0`, `"warn"` or `1`
    (alone or as the first item of an array) is a `silencing` finding at that line, with the
    message "write an exception with arch.exception({ rule, files, reason })";
  - a block that `arch.exception(...)` returns is built when the configuration loads, so it is not
    in the file's text and passes; so do `ds.scoped(...)` and `ds.tokenFiles(...)`;
  - an empty reason makes the helper throw, so ESLint cannot load the configuration and the lint
    entry could not run (never "passed").
  A warning counts, because the lint command has no `--max-warnings 0` (005 decision D14).
- **Limits**:
  - A block built outside that file (imported from another module) is not seen.
  - The global ignores are not checked.
  - The report does not list exceptions, because ESLint's output carries no configuration.
- **Alternative rejected**: research R3's `exceptions` list in `codebase.checks.json`, turned into
  blocks by the config. It is a second place for lint configuration and a new list field that verify
  would have to validate. FR-003 names the lint configuration as the mechanism.

### E4. Rule 8: design-system lint 0.3.0

Taken as research R4 decided it, with every review fix.

- **Plugin**: namespace `ds` with five named rules:
  - `no-hex-color`
  - `no-arbitrary-value`
  - `no-physical-direction`
  - `no-color-function`
  - `no-text-direction`
- **Style sheets** are parsed by `@eslint/css` 2.0.1 in tolerant mode.
- **Default export**: the object `{ plugin, configs, scoped, tokenFiles }`. Calling `.map` on it
  throws, so the old way of using it fails loudly instead of weakening the check (probed in R4).
- **Peer range**: `eslint ^10.0.0`. The template and the toolkit pin 10.16.0.
- **Template block**:
  - `ds.scoped('apps/web/src', …)` covers all eight script extensions and `.css`.
  - It ignores `apps/web/src/generated/**` and the test files under web source (`**/*.test.*`,
    `**/tests/**`; owner answer).
- **Base config**: the typescript-eslint base mapping is widened to the eight extensions too.
- **Owner answers applied**:
  - `dir="auto"` passes.
  - Named colors pass; they are a written limit.
  - In hand-written styles, every length other than 0 and 1px fails.
  - `apps/web/index.html` is not covered.
- **Written limits** (from the review): style objects reached indirectly (apart from the member map
  and the conditional, which are added), lengths in CSS text inside strings, preprocessor sheets,
  and files outside `apps/web/src`.
- **Release**: tokens, components, patterns and eslint-config all go to 0.3.0. The patterns peer on
  components becomes `^0.3.0`. Then `pnpm ds:release`.
- **How verify labels findings**: for version 5 apps, the lint entry's `ruleMap` `ds/` → 8 now
  matches the real rule id. The message-prefix branch of the eslint adapter **stays**: version 4
  apps keep design-system lint 0.2.0, whose `ds/…` id is only in the message of a
  `no-restricted-syntax` finding, and verify still runs those apps with their own list (FR-016). A
  unit test pins that a version 4 lint output still labels its design-system findings 8 (analysis
  finding H2).
- **The template's lint configuration moves with the export** (second analysis, finding H3). The
  template's `eslint.config.js` calls `ds.map(...)`, which throws on the 0.3.0 object. So the task
  that proves the 0.3.0 release (T027) also writes the template's whole lint configuration for
  0.3.0 (`contracts/app-checks-v5.md`, "Lint configuration"): the base mapping on eight
  extensions, `ds.scoped(...)` with its ignores, and the `i18n.ts` exception through
  `arch.exception` (the template's `i18n.ts` sets `document.documentElement.dir`). The later
  template task for rule 8 (T030) no longer touches `eslint.config.js`.
- **005's same-line test and the other pins in `plugin.test.ts`** (first analysis M1, second
  analysis M1). `packages/checks/tests/eslint/plugin.test.ts` proves FR-006 (a rule 5 and a rule 8
  finding on the same line). It also pins what the check package exports. Each pin moves in the
  task whose change breaks it:
  - the plugin version `0.1.0` in `plugin.meta`: T004 (checks 0.2.0);
  - the rule list ("exactly five rules", `LABELS`, `IDS`), the allowed config keys (the typed block
    adds `languageOptions`) and the table of which rule is on for which file: T013 for
    `arch/tenant-access` (it registers the rule and the typed block), T035 for
    `arch/primitive-location`;
  - the "nothing else" check of the configs: T016 (exactly the five `no-unsafe-*` rules);
  - the allowed config keys and plugins for the style-sheet block (`language`, `languageOptions`,
    the `css` plugin) and a `.css` row in the file table: T031;
  - the uses of the 0.2.0 list (`ds.map(...)` and `ds[0]`), the message-prefix split in the
    same-line test, and the expected `no-restricted-syntax` ids of the two inline-configuration
    cases, which become `ds/…` rule ids: T029, keeping what each test asserts.
- **Starter set**: the starter lint grows from 43 to about 370 lines. See plan, Complexity Tracking.
- **[UNPROBED]** The full four-package release with the toolkit suites (research R4 "what remains
  unproven").

### E5. Silencing in style sheets

- **Change**: `arch/no-silencing` gains a style-sheet branch. When
  `context.sourceCode.ast.type === 'StyleSheet'`, it reports every `eslint-disable`,
  `eslint-enable` and `eslint-…` directive comment.
- **Where it applies**: `apps/web/src/**/*.css`, through a block in `configs.recommended` with
  `language: 'css/css'`. The plugin then needs `@eslint/css`.
- **Packaging decision**: the check package declares `@eslint/css` 2.0.1 as a peer, not a
  dependency. The app gets it from the design-system lint, which depends on it.
- **[UNPROBED]**:
  - How the `@eslint/css` source code exposes comments. The fallback is a scan of the source text,
    which the 005 silencing rule already does for scripts.
  - The peer resolution through the two vendored tarballs.
- **Duplicate and scan markers** (`jscpd:ignore`, `nosemgrep`) in `.css` files are already found by
  the `codebase-check silencing` program (read: it scans every file).

### E6. Home locations: `arch/primitive-location`

- **Rule**: `docs.codebaseRule: 'locations'`, ported from the research R2 prototype.
- **The table**: the 12 primitives and their home files, as FR-010 lists them. The rule follows the
  import from `@codebase/primitives` and `@codebase/web-primitives`, so a renamed import is still
  caught and a look-alike function from another file is not.
- **Where it applies**: every script file under `apps/api/src` and `apps/web/src`. It leaves out
  the generated folders and the test folders.
- **In the check list**: the lint entry gains the label `locations`, and the `notBuilt` entry for
  locations is removed.
- **Proof**: R2 probed a 132-case table with 0 unexpected results.

### E7. Rule 11: `codebase-check constraints apps/api`

**The new list entry `constraints`:**
- `rules: ["11"]`
- `needs: ["app-loads"]`, so a load failure is never reported as rule 11.
- Its place is right after `generated-current`.
- Findings format.

**The build must be current (spec Edge Cases; first analysis H1, second analysis H1).** The
program reads the built app, so before anything else it checks the build:
- `<api-folder>/dist/app.js` missing: could not run (exit 2).
- **Stale**: the newest `.ts` file under `<api-folder>/src`, excluding `<api-folder>/src/generated/**`,
  is newer than the newest `.js` file under `<api-folder>/dist` (modification times). Could not
  run (exit 2), with the message "the API build is older than its source; build it first (`pnpm
  typecheck`)". It is never "passed".
- Why `src/generated/**` is left out: `pnpm gen:api` runs `build:contracts`, then the API build,
  then `codebase-gen`, which always rewrites `src/generated/schema.ts` from the built app (read:
  `writeGenerated` in `packages/primitives/src/gen/generate.ts` writes every file each time). So
  right after `pnpm gen:api` that file is newer than `dist`, although nothing is stale. Its content
  is derived from the built app and checked by `generated-current`; the program itself never reads
  it (it reads the tables from `dist/app.js`; read: the research R6 prototype).
- Why modification times are enough: the template's `tsc` build is not incremental, so every build
  rewrites every output file; an incremental build would still rewrite the output of every changed
  file. The proving task (T019) checks this on a generated app, and that the check does not report
  a stale build right after `pnpm gen:api`.
- In CI and in verify, the `needs` chain (`app-loads`, which needs `typecheck-api`) builds first. A
  subset run (`node scripts/checks.mjs constraints`) adds no `needs`, so it relies on this check.

**Part A (research R6):**
1. Read the declared invariants from the built app:
   - Walk `modules[].entities[]`.
   - Read each table with drizzle-orm's `getTableConfig` and `getTableColumns`.
2. Apply the app's migrations to an in-process PostgreSQL:
   - Engine: PGlite 0.4.6, which embeds PostgreSQL 17.5 (owner answer).
   - Follow the order of the journal.
   - Split each file on the statement breakpoint.
   - Run them in one transaction.
3. Read the catalog. Constraints count only when validated and enforced. On PostgreSQL 18 and
   newer, the `contype 'n'` rule applies.
4. Compare the two. Each declared item the database lacks is one finding.

**Part B** (on by default; owner answer for FR-008):
- Call `drizzle-kit/api`'s `generateDrizzleJson` and `generateMigration` against the latest
  snapshot.
- Each statement it would write is one finding.
- The TTY guard turns an interactive prompt into a finding.

**Findings** (FR-007; second analysis, finding M5):
- A finding names the entity (`<module>.<name>`) and the field where the finding concerns one;
  otherwise it names the table, and the migration file where there is one:
  - `column`, `required`, `organization`, `unique`, `reference`: the entity, the field, the column
    and the table;
  - `table`, `primary-key`: the entity and the table;
  - `migration`: the migration file and the failing statement's line, and the table when the
    statement names one;
  - `drift`: the statement `db:generate` would write, which names the table.
- The file is the entity's home `apps/api/src/<module>/server/schema.ts`, which E6 now enforces.
  For `migration` it is the migration file; for `drift` it is `apps/api/drizzle/meta/_journal.json`.
- The line is the field's key inside the entity's `defineEntity` call (for a table finding, the
  call itself).
- A migration that does not apply to an empty database is a finding at the failing statement.
- No absolute path appears in a message (R6 risk).

**Packaging [UNPROBED]:**
- The program resolves `drizzle-orm`, `drizzle-kit/api` and `@electric-sql/pglite` from the API
  package (`createRequire` anchored at `apps/api/package.json`). That way it reads the tables with
  the drizzle-orm copy that built them.
- PGlite 0.4.6 becomes an exact devDependency of `apps/api`. `@codebase/checks` stays a root
  devDependency only, like `app-loads`.
- Research R6 probed a different packaging: the check package as a devDependency of `apps/api` as
  well, with optional peers. That is the fallback if the proving task fails.

**Other points:**
- **Not added**: research R6's list of PostgreSQL extensions. A migration that needs an extension
  fails as "does not apply to an empty PostgreSQL". This is a written limit until a module needs
  one (constitution VIII).
- **Toolkit**: PGlite 0.4.6 also becomes a root devDependency, for the program's unit tests.
- **Pins**: a template-versions test pins PGlite and requires that its PostgreSQL major version
  equals the major version of the compose image.
- **Run time**: research R6 measured 2.2 to 6 s per run; SC-003 allows 10 s.

### E8. Toolkit check list and target detection

**Changes to `check-list.ts`:**
- It accepts `kind: "toolkit"`.
- For a toolkit list, `profile` names the profile the end-to-end suite generates (`web-business`).
- There is no `templateVersion` in a toolkit list. Verify reads the version from
  `templates/web-business/template.json` and applies the version floor only to app lists.
- `target.name` comes from the root `package.json`, as for apps (`codebase-toolkit`).
- A kind that is neither `app` nor `toolkit` is still an invalid list.

**The six checks of the toolkit list (FR-011):**

| id | Command (at the toolkit root) | Rules | Format |
| --- | --- | --- | --- |
| `typecheck` | `pnpm exec tsc --noEmit -p tsconfig.json` | | tsc (`typecheck`) |
| `ds-lint` | `pnpm exec eslint packages/design-system packages/web-primitives/src packages/web-primitives/tests/fixture` | 8 | eslint (`ds/` → 8) |
| `duplication` | `node packages/checks/bin/codebase-check.mjs duplication` | 9 | findings |
| `security` | `node packages/checks/bin/codebase-check.mjs security --rules templates/web-business/config/semgrep-rules.yml` | 10 | findings (tool: semgrep) |
| `unit-tests` | `pnpm exec vitest run` | | vitest (`tests`) |
| `e2e` | `pnpm exec vitest run --config vitest.e2e.config.ts`, timeout 2,700 s | 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, locations | vitest, seeded coverage (E11) |

**Further points:**
- `notBuilt`: rule 2 (011), rule 3 graph half (011), rule 4 isolation test (006), rule 12 (010).
  `ruleInfo`: rule 3 part "type level", rule 4 part "static guard" (E16). The toolkit's `[rule 3]`
  and `[rule 4]` tagged tests prove those parts only, as an app's checks do.
- **No `always` entries**: the toolkit's end-to-end tests clean up after themselves.
- **No `needs`**: every check runs even when an earlier one fails (FR-011, research R8).
- **Workspace source**: the toolkit runs the check programs from the workspace source
  (`packages/checks/bin`), not from a vendored copy. They are the same program files that the
  template vendors.
- **Toolkit root files**:
  - `eslint.config.js`, the design-system rules only: `ds.scoped` per folder, `ds.tokenFiles` for
    `tokens.css`, `noInlineConfig` and an `arch/no-silencing` block for the same folders (script
    files and `.css`), written in `contracts/toolkit-verify.md`.
  - `.jscpd.json`: the template's values plus the toolkit's ignore list from research R8.
  - `.semgrepignore`: the list from research R8.
  - A `.gitignore` entry for `.codebase/`.

### E9. The security program's `--rules` argument

`codebase-check security` gains `--rules <file>` (default `config/semgrep-rules.yml`). The version
pin still comes from `codebase.checks.json` `tools.semgrep` in the folder it runs in, and the
toolkit list pins Semgrep 1.180.0 too.

The toolkit and every new app are scanned with one rules file. A unit test pins that file's path and
its sha256 (owner answer 8a of 005).

**Alternative rejected**: a Semgrep adapter in verify. It would be a second reader of the same JSON.

### E10. Where toolkit verify runs, and its fingerprint

The run that counts as evidence is in the WSL copy, as research R8 says.

**`scripts/verify-wsl.sh`:**
- Loads Node 24.
- Puts `~/.local/bin` on `PATH`.
- Sets the Playwright library path when that folder exists.
- Runs `scripts/sync-wsl.sh`.
- Runs `node packages/cli/src/main.ts verify "$@"` in `~/codebase-kit`.
- Copies `.codebase/verify-report.json` and `.md` back to the Windows tree's `.codebase/`.
- Exits with verify's status.

**Changes to `sync-wsl.sh`:** it gains `--exclude='/.codebase/'` and `--exclude='/.impeccable/'`.

**The fingerprint:**
- It is the copy's: the files the run checked. It is not the Windows tree's, because the Windows
  tree also holds `benchmark/` and `specs/`, which the toolkit does not check and the sync leaves
  out.
- To show that the report matches the Windows tree, the wrapper runs the sync again with
  `--dry-run --itemize-changes` after verify. Any listed change means the tree changed during the
  run, and the wrapper says so and exits non-zero.
- No fingerprint scope field is added to the list format.

**[UNPROBED]**:
- The dry-run comparison.
- Whether the toolkit's unit and end-to-end tests write any file into the copy that `.gitignore`
  does not ignore. If one does, the run ends "files changed during the run".

**On Windows** the same command runs, but Semgrep and Docker are missing, so those checks are "could
not run" there. That run is never evidence (spec Edge Cases).

### E11. Seeded coverage in the toolkit report

The `e2e` entry of the toolkit list gets `report.coverage: true`. The vitest adapter then reads a
tag from every test title. **The tag format is fixed in verify, not configured** (constitution VIII,
analysis finding C1): `[rule N]` stands for rule N, and `[<label>]` for a label outside the numbered
rules that the entry's `rules` names (here `[locations]`). Bracketed text that matches neither is
ignored. A test title carries at most one tag.

**Rows for rules only an app can break** (1, 3 type level, 4 static guard, 5, 6, 7, 11,
`locations`). The row is decided by the tagged tests alone; a failing test without a tag fails the
`e2e` check (and so the overall result) but no rule row (first analysis, finding M2). The order and
the exact rule are written once, in `data-model.md` ("The row rule"); this table is the same rule
for a coverage entry, checked from the top:

| Result | When |
| --- | --- |
| failed | A test tagged for the label failed (the finding names the label, the test file and the line). Or the `e2e` check passed and no test tagged for the label ran: the list claims a rule that no test covers. |
| could not run | The `e2e` check could not run. Or it has a `suite-failed` finding: a test file failed to load, so the titles and tags in it cannot be read, and **every** row the entry decides is "could not run" (second analysis, finding H2; E15). Or it did not pass and no test tagged for the label ran. |
| passed | At least one test tagged for the label ran, and every one of them passed. The row's note lists their titles. |

**Rules 8, 9 and 10** have two sources: the direct check and the seeded tests. The row shows the
worse of the two (failed, then could not run, then passed). A green direct check with no end-to-end
run is "could not run", and so is a green direct check when `e2e` has a `suite-failed` finding.

**Test titles**: the seeded tests of 005 and of 005b gain the tag in their titles, for example
`r5-request [rule 5]: …`. This touches 005's end-to-end test files. They are toolkit code, not 005's
documents. A tag names a row label that the case asserts a finding (or a pass) for. A case whose
only finding is `silencing` carries no tag, because `silencing` has no row in the rules table (as
in 005). `s-css-disable` asserts a rule 8 finding at the color as well, so its title carries
`[rule 8]` (second analysis, finding L3).

**Limit**: the tag mapping was proven on a stand-in suite only (research R8). A wrong title fails
the row, which is the safe direction.

**OQ1** (answered, section 4) sets the same "never checked" rule for every row (E15).

### E12. Rows for checked labels in the report

`ruleRows` gains rows for labels outside 1 to 12 that an entry's `rules` names, here `locations`.
The row's result follows the same rule as a numbered row. The row is placed after rule 12, where the
not-built locations row was.

`summary.notBuilt` drops by one for `locations`. The report schema stays
`codebase-verify-report/1`: the change adds a row and no key. `contracts/evidence-report.md` of 005
is edited in place to match (owner answer Q1 a).

**The rule 4 rows** (E16): the checked row gets `ruleInfo.4` = `{ "part": "static guard", "note":
<the rule 4 limits> }` (FR-001), and the `notBuilt` part entry gives the row "4 (isolation test)",
not built yet, spec 006. With rule 11 and `locations` checked, `summary.notBuilt` is 4 in a fresh
app.

**The rule 8 note** "known gaps … closed by spec 005b" is replaced by the written limits of E4.

### E13. Template version 5 check list

The list has 18 entries:
- The 17 entries of version 4.
- Plus `constraints` (step 6, after `generated-current`; E7).

**Rules per entry:**
- The lint entry gains rule 4 (its static guard) and `locations`.
- `constraints` carries rule 11.

**`notBuilt`**: rule 2 (011), rule 3 graph half (011), rule 4 isolation test (006), rule 12 (010).
**`ruleInfo`**: rule 3 part "type level"; rule 4 part "static guard" with its note; rule 8 note.

**CI steps** are 0 to 18. The runner's last line becomes `CI passed: steps 0–18.`. The runner
computes it from the list length, so `scripts/checks.mjs` is not edited; only the tests that read
the line change (analysis finding L3). The sequences in the step-list test become:

| Case | Steps |
| --- | --- |
| green | 0 to 18 |
| failing unit test | 0 to 13, then 18 |
| missing Docker | 0, then 18 |

The root `typecheck` alias does not change. The `constraints` entry is not part of it, because it
needs PGlite and is a rule check.

### E14. What 005b does not take from 005's follow-up list

These two follow-ups are not in 005b's spec, so they are not planned. They stay on the follow-up
list (work-log); the owner confirmed this on 2026-12-10 (answer 5a):
- **A list-integrity note** in the report, comparing an app's list with the template's.
- **The double report** of a duplication or scan marker in a script file. `arch/no-silencing` and
  the silencing program both report it, and both findings are true.

### E15. Rows of rules that were never actually checked (owner answer OQ1 a)

005's rule: a row is `failed` if any of its checks has a failing finding for it, `could-not-run` if
any of its checks could not run (and none failed for it), else `passed`. 005b adds one condition to
`could-not-run`:

- A row is `could-not-run`, unless it is `failed`, when one of its checks reports that it **could not
  check a file**:
  - an ESLint parse error (the eslint adapter's code `eslint/fatal`): no rule was checked on that
    file;
  - a test file that failed to load (the vitest adapter's code `suite-failed`): none of its tests
    ran.
- A failing finding for **another** rule does not make a row `could-not-run`. Example: when the
  lint entry fails only with rule 5 findings, ESLint still checked rules 4, 6 and 8 and `locations`
  on every file it parsed, so those rows stay `passed`. This is the narrow reading of the owner's
  words "a rule row that was never actually checked", not research section 4's wider "failed only
  with findings for other labels".
- The seeded-coverage rows of the toolkit follow the same rule (E11; second analysis, finding H2):
  a `suite-failed` finding in the `e2e` entry makes **every** row that entry decides
  `could-not-run` unless it is `failed`, because the titles and tags in a file that failed to load
  cannot be read. There is one rule, written once in `data-model.md` ("The row rule").

**Cost**: one more condition in `ruleRows`, read from finding codes the adapters already write, plus
unit tests and the wording in 005's `contracts/evidence-report.md`. The estimate stays 0.15 day.
The report schema does not change.

### E16. Rule 4 in two parts (owner answer 9a, 2026-12-10)

- **Why** (second analysis, finding C1): the constitution's rules table names rule 4's enforcer
  "per-module integration test template" (Principle IV: "member cannot read or write another
  organization's data", every endpoint). Spec 006 builds it. Principle V says a rule whose check a
  later spec adds MUST be listed as not built yet and MUST NOT count as passed. `arch/tenant-access`
  is a static guard, so a rule 4 row that reads "passed" from it alone would break Principle V.
- **Decision**: rule 4 is split the way rule 3 already is (rule 3 has `ruleInfo.3.part` "type
  level" and the `notBuilt` entry `{ "rule": "3", "part": "graph half", "spec": "011" }`):
  - **static guard**: `arch/tenant-access` (E2) in the lint entry, with `ruleInfo.4` =
    `{ "part": "static guard", "note": <the limits> }`. Its row reads passed, failed or could not
    run like any checked row.
  - **isolation test**: the `notBuilt` entry `{ "rule": "4", "part": "isolation test", "spec":
    "006" }`. Its row reads "not built yet" with spec 006. Nothing about it counts as passed.
- **Report**: a fresh app shows 4 entries not built yet: rule 2 (011), rule 3 graph half (011),
  rule 4 isolation test (006) and rule 12 (010).
- **Toolkit list**: the same `ruleInfo.4` part and `notBuilt` entry. Principle V applies to every
  verify report, and the toolkit's `[rule 4]` tests prove the static guard only, as its `[rule 3]`
  tests prove rule 3's type level only.
- **No code change for the shape** (read): `check-list.ts` accepts a `part` in `ruleInfo` and in
  `notBuilt` for any rule, and `ruleRows` in `report.ts` takes the checked row's part from
  `ruleInfo` and gives each `notBuilt` entry its own row. Only the list, its pins and the contracts
  change (T017, T051, T053; 005's contracts in T017).
- **Not a constitution change**: the rules table already names the integration test template as
  rule 4's enforcer; this only reports it truthfully.
- **Order with spec 006** (the same rule is written in 006's plan, "Rule 4 handover"; either may land
  first, and 006 is expected first because 005b waits for 005 Done):
  - 006 always adds its check entry `isolation`, naming rule 4, to the template and its app.
  - The part not built yet stays listed with its spec: if 005b has not landed, 006 writes
    `{ "rule": "4", "part": "static guard", "spec": "005b" }` and `ruleInfo.4` part "isolation
    test"; if 005b has landed, 006 removes the `isolation test` part entry and `ruleInfo.4.part`, in
    the template, the app and the toolkit's list.
  - The spec that lands second merges the two parts into one checked rule 4 row and edits 005's
    `contracts/check-list.md` and `contracts/evidence-report.md` in place. Then three `notBuilt`
    entries remain (rule 2, rule 3 graph half, rule 12).
  - Template numbers: each spec's release takes the next number when it lands; "version 5" in this
    spec's documents means that next number.

## 4. Owner answers (2026-12-10)

The plan left three questions open: Q1 (plan) and the two follow-ups that 005 logged for 005b, OQ1
and OQ2. The owner answered all three on 2026-12-10, option a each time. They are also in the spec's
Clarifications and the work-log's Decisions table.

- **Q1. Contracts of 003 and 005 → a) edited in place.** The implementation updates, in the same
  change as the code they describe, each edit in a named task (second analysis, finding M2; the
  list is in the plan, "Owner answers"):
  - 003's `shell-layout.md` (CI steps 0–18, the `constraints` entry; T022) and
    `design-system-packages.md` (five rules, object export, `@eslint/css`; T029);
  - 005's `check-list.md`: the exception mechanism in "Lint configuration" (T011); the lint entry's
    rule 4 and the rule 4 part split in `notBuilt` (T017);
    the version 5 table and the removal of rule 11 from `notBuilt` (T022); `locations` (T036); the
    Windows signal limit, if it is recorded (T049);
  - 005's `evidence-report.md`: the row rule (T009); the rule 4 rows, static guard and isolation
    test (T017); the rule 11 row (T022); the rule 8 note (T030); the `locations` row (T036).
- **OQ1. Rules-table wording (005 review finding 4) → a) a row that was never actually checked reads
  "could not run".** What 005 found: a rule's row says "passed" when its check failed only with
  findings for other labels, for example a lint parse error, after which rules 5, 6 and 8 were not
  checked on that file. The rule 005b builds is E15: a parse error or a test file that failed to
  load makes the rows of that check "could not run" (unless failed); a finding for another rule
  does not. Estimate 0.15 day (task T009).
- **OQ2. Ctrl-C and signals on Windows → a) add a Windows test.** The app runner's Ctrl-C handling
  (`CI interrupted at <id>.`, exit 130, clean-up still runs) and "a command stopped by a signal is
  could not run" are proven by tests on Linux only.
  - **The task** (T049): a Windows-only test that starts the runner in a new console group and
    sends CTRL_BREAK (Node has no portable way to send Ctrl-C to a child). If the test shows the
    runner needs a Windows branch, the task adds it, with the test.
  - **The owner's fallback**: if Windows cannot be driven this way from a test, the task records it
    as a known limit, with the evidence (the commands tried and what each did), in `evidence.md`,
    the template README and the check-list contract.
  - **Estimate**: 0.25 to 0.5 day.
- **Other answers of the same day**: 005's two extra follow-ups stay for later (5a, E14).
  Implementation of 005b waits until 005 is Done (6a, task T001); no exception is recorded.
- **Second analysis (answer 9a, 2026-12-10) → a) apply every fix, and split rule 4** into "static
  guard" (005b) and "isolation test" (not built yet, spec 006), like rule 3 (E16). The report then
  lists 4 entries as not built yet. Not a constitution change.

## 5. Size, re-added from the as-built rows

| Work package | Days | Source |
| --- | --- | --- |
| Rule 4 rule, unit tests from the 56-case matrix, typed block, `no-unsafe-*`, README | 1.25 | R3 (1.75 less what other rows count) |
| Rule 8: design-system 0.3.0 plugin with review fixes, tests, four-package release, template block, toolkit test changes | 2.0 | R4 (reviewed) |
| Rule 11 program (parts A and B, build check), unit tests on PGlite, template wiring, packaging proof | 1.2 | R6 |
| Locations rule and its 132-case table | 0.4 | R2 |
| Silencing in style sheets | 0.15 | agent estimate |
| Exception helper, and the check that fails an exception written by hand (E3) | 0.2 | agent estimate (+0.1, second analysis M4) |
| Toolkit verify: list kind, toolkit list and root files, `--rules`, seeded coverage, wrapper | 0.7 | R8 |
| Report: checked-label rows, notes, rule 4 in two parts (E16) | 0.15 | agent estimate (+0.05, second analysis C1) |
| OQ1: rows of rules never actually checked (E15) | 0.15 | owner answer, agent estimate |
| OQ2: Windows proof of Ctrl-C and signals, or the recorded limit | 0.25 to 0.5 | owner answer, agent estimate |
| Seeded end-to-end cases (46: 40 that must fail, 6 that must pass) and the CI run for the new step | 0.75 | R3, R4, R6, agent (one case more, one CI run less: second analysis M4, L1) |
| Template version 5 release, pinned tests (including the pins of `plugin.test.ts`), README, contract updates | 0.65 | as in 005 (+0.05, second analysis M1, M2) |
| Bootstrap evidence, fresh-app and toolkit verify reports, independent review fixes | 0.6 | as in 005 (0.5) plus the toolkit run |
| **Total** | **8.45 to 8.7** | |

The 46 seeded cases (first analysis L1, second analysis M4): rule 4 has 6 (4 must fail: raw read,
raw write, silenced, exception written by hand; 2 must pass: scoped access, exception), rule 8 has
34 (31 seeds, 3 regression checks that must pass), rule 11 has 3 (2 must fail; the no-Docker case
must pass), locations 2 and style-sheet silencing 1.

- **Range**: 7.4 to 10.35. The middle (8.45 to 8.7) is inside size M (10); **the top of the range is
  over M**, because the owner's answers to OQ1 and OQ2 add 0.4 to 0.65 day and the second
  analysis's fixes about 0.2 day.
- **The size checkpoint (T026)** comes after US1 and US2 (rules 4 and 11) and before US3, so it
  comes before any work that either cut removes (second analysis, finding M3).
- **Cuts if the checkpoint projects over M** (spec, Size; plan, Size), in this order:
  1. **Cut 1**: leave `ds/no-color-function` and `ds/no-text-direction` off in `configs`, and drop
     their 7 seeds. They stay written in the plugin, as in research R4 item 11. This defers that
     part of FR-004 (color functions, hand-set text direction), so taking the cut needs the owner
     to edit FR-004 at the checkpoint. It saves about 0.45 day.
  2. **Cut 2**: the smallest toolkit verify. The six checks, seeded coverage (FR-012) and the
     runner's fixture tests (T045, FR-014) all stay. The wrapper script `scripts/verify-wsl.sh`
     with its dry-run comparison (T046 keeps only the two excludes in `scripts/sync-wsl.sh`) and
     the recorded negative run on a scratch copy (T047) are dropped. The evidence run is then done
     by hand in WSL with the wrapper's steps (quickstart section 5), written in `evidence.md`, and
     US5's second scenario stays proven by the fixture tests. No requirement changes (second
     analysis, finding M6). It saves about 0.25 day.
  - With both cuts, the top of the range is about 9.65 days, inside M.
