# Contract: seeded violations of 005b (FR-017, SC-001)

**Counts** (first analysis L1, second analysis M4): 46 cases, of which 40 must fail and 6 must pass
(rule 4: 6, rule 8: 34, rule 11: 3, locations: 2, style-sheet silencing: 1). If the size
checkpoint takes cut 1, the 7 rule 8 seeds of the extra forms are dropped (39 cases).

**What each case does.** It is planted into a freshly generated app of template version 5. Then:
- The check that owns the case fails, naming the right label, the file and the line. The label is
  read through the runner module and adapters, as in 005 D11.
- The app's runner (`node scripts/checks.mjs <id>`) exits non-zero for that entry.
- When the seed is removed, the entry passes again.

**Tag.** Each case title carries its tag (toolkit-verify contract): the row label the case asserts
a finding or a pass for. A case whose only finding is `silencing` carries no tag, because
`silencing` has no row in the rules table (as in 005). `s-css-disable` asserts the rule 8 finding at
the color too, so its title carries `[rule 8]`.

**CI runs.** As in 005, one full CI run per check step that owns a rule. For 005b that adds one run,
for the new `constraints` step, as a case of 005's `packages/cli/tests/seeded-ci.e2e.test.ts`. The
lint step's CI run from 005 already covers rules 4 and 8 and `locations`, so no other new CI run is
added.

## Rule 4 (`lint`, label 4)

| Case | Seed | Expected |
| --- | --- | --- |
| `r4-raw-read` | `apps/api/src/system/server/schema.ts`: a tenant entity `memo`; `server/operations/count-memos.ts`: `db.select().from(memo.table)`. Neither file is registered in the module, so the generated files and migrations stay current. | `arch/tenant-access` (`tenant`) at the `from(...)` line |
| `r4-raw-write` | The same entity; an operation that runs `db.insert(memo.table).values(...)` | rule 4 at the `insert(...)` line |
| `r4-scoped-passes` | The same read through the organization-scoped access | the lint entry passes |
| `r4-exception` | `r4-raw-read`, plus `arch.exception({ rule: 'arch/tenant-access', files: [<operation>], reason: … })` | passes; the report's rule 4 (static guard) row is still "passed", checked by `lint` |
| `r4-silenced` | `r4-raw-read`, plus an `eslint-disable-next-line` comment | fails: rule 4 and `silencing` |
| `r4-exception-by-hand` | `r4-raw-read`, plus a block written by hand in `eslint.config.js`: `{ files: [<operation>], rules: { 'arch/tenant-access': 'off' } }` | fails: `silencing` at the block's line (FR-003). No tag: its only finding is `silencing`. |

In every rule 4 case, the report's rule 4 (isolation test) row stays "not built yet" (spec 006).

## Rule 8 (`lint`, label 8)

There is one case per form of FR-004, planted in a page file, a slot file and a style sheet under
`apps/web/src`, each tagged `[rule 8]`. Research R4's seed list has 31 seeds:
- **24 for the gaps:** style objects and style sheets for hex colors, arbitrary values and
  physical directions; every script extension (`.jsx`, `.js`, `.mjs`, `.cjs`, `.mts`, `.cts`);
  corners, float and clear; arbitrary properties and the `(--var)` shorthand.
- **7 for the extra forms:** 3 color functions and 4 hand-set directions.

There are also three regression checks:
- `dir="auto"` passes.
- A test file under `apps/web/src` is not linted.
- The clean template passes with only the `i18n.ts` exception.

## Rule 11 (`constraints`, label 11)

**Build first.** Every rule 11 case builds the API after planting its seed and before running the
entry (`node scripts/checks.mjs build-contracts typecheck-api constraints`, or the runner module
with the `needs` chain). Without the build, the check reads "could not run" (exit 2) instead of a
rule 11 finding (exit 1). A test that expects a rule 11 finding asserts exit 1, never 2. The
`gen:api` and `db:generate` steps of a case leave the build current: the stale-build rule leaves
`<api-folder>/src/generated/**` out, and `db:generate` writes no `.ts` file under `src`
(`contracts/constraints-check.md`).

| Case | Seed | Expected |
| --- | --- | --- |
| `r11-missing-migration` | Add a module with one entity, run `gen:api` and `db:generate`, then add `.unique()` to a field without regenerating | `rule-11/unique` (part A) and a `drift` finding (part B), naming the entity and the field. After `db:generate`, it passes. |
| `r11-edited-migration` | Remove the `UNIQUE` from the generated migration | `rule-11/unique` at the entity's field. Restored, it passes. |
| `r11-no-docker` | Run the entry, after the build, with Docker unavailable on `PATH` | it passes on the clean app |

## Home locations (`lint`, label `locations`)

| Case | Seed | Expected |
| --- | --- | --- |
| `loc-server` | `defineEntity` inside `server/operations/<name>.ts` | one `locations` finding naming `defineEntity` and `server/schema.ts` |
| `loc-web` | `defineOperation` inside `web/pages/<name>.tsx` | one `locations` finding naming `defineOperation` and `server/operations/<name>.ts` |

## Silencing in a style sheet (`lint`, label `silencing`)

| Case | Seed | Expected |
| --- | --- | --- |
| `s-css-disable` | `/* eslint-disable ds/no-hex-color */` above `color: #fff` in a `.css` file under `apps/web/src` | `silencing` at the comment, and rule 8 at the color. Tag `[rule 8]`; it counts for the rule 8 row only (`silencing` has no row). |

## Toolkit seeds (FR-014; not permanent end-to-end tests)

If the size checkpoint takes cut 2, the recorded run on a scratch copy below is dropped; the
permanent unit tests stay.

**Permanent unit tests** of the runner, on a small fixture folder that holds a toolkit-kind list:
- a passing run;
- a failing unit test;
- a clone;
- a high-severity pattern (with a stub scanner);
- a missing tagged test for a claimed rule.

**One recorded run** on a scratch copy of the real toolkit, with three seeds:
- `expect(1 + 1).toBe(3)` in a test;
- a copy of `packages/cli/src/new.ts` under `scripts/` as `.mjs`;
- `crypto.createCipher(...)` in `scripts/seed.mjs`.

Verify must exit 5 with the three findings. The run is recorded in `evidence.md`.
