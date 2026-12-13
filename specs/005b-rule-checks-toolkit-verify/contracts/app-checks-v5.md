# Contract: the app's check list and CI in template version 5

This contract changes `specs/005-architecture-checks-verify/contracts/check-list.md`. Every rule
there still holds unless a line below says otherwise. The implementation edits 005's file in place
to match (owner answer Q1 a, 2026-12-10), each edit in the task named in the plan's list ("Owner
answers": T011, T017, T022, T036, T049).

## Entries (18)

| Step | id | Command (in the app) | Rules | Report format | Needs |
| --- | --- | --- | --- | --- | --- |
| 1 | `install` | `pnpm install --frozen-lockfile` | | exit (`build`) | |
| 2 | `build-contracts` | `pnpm exec tsc -p tsconfig.json` in `packages/contracts` | | tsc (`build`) | install |
| 3 | `typecheck-api` | `pnpm exec tsc -p tsconfig.json` in `apps/api` | 3 | tsc | build-contracts |
| 4 | `app-loads` | `pnpm exec codebase-check app-loads apps/api` | 3 | findings | typecheck-api |
| 5 | `generated-current` | `pnpm exec codebase-gen --check` in `apps/api` | 5 | exit | app-loads |
| 6 | **`constraints`** | **`pnpm exec codebase-check constraints apps/api`** | **11** | **findings** | **app-loads** |
| 7 | `typecheck-web` | `pnpm exec tsc -p tsconfig.json --noEmit` in `apps/web` | | tsc | build-contracts |
| 8 | `lint` | `pnpm exec eslint .` | **4** (static guard), 5, 6, 8, **locations** | eslint (rule from `docs.codebaseRule`; `ds/` → 8; others `lint`) | build-contracts |
| 9 | `boundaries` | as in 005 | 1, 5, 6, 7 | findings | install |
| 10 | `duplication` | as in 005 | 9 | findings | install |
| 11 | `security` | as in 005 | 10 | findings | install (tool: semgrep) |
| 12 | `silencing` | as in 005 | | findings (`silencing`) | install |
| 13 | `unit-tests` | as in 005 | | vitest (`tests`) | build-contracts |
| 14 to 18 | `image`, `up`, `healthy`, `e2e`, `down` | as in 005 (CI compose project `<app>-ci`, port 3100) | | as in 005 | as in 005 |

**`notBuilt`** (4 entries; owner answer 9a, research E16):
- rule 2 (011)
- rule 3, part "graph half" (011)
- rule 4, part "isolation test" (006): `{ "rule": "4", "part": "isolation test", "spec": "006" }`
- rule 12 (010)

**`ruleInfo`:**
- `3`: part "type level".
- `4`: part "static guard", and the note "a static guard: a table passed through `unknown` and a
  cast, and SQL text built at run time, are not seen; spec 006's isolation test is the run-time
  proof".
- `8`: note "not covered: named colors, `apps/web/index.html`, preprocessor style sheets, style
  objects reached through functions or other prop names, lengths in CSS text inside strings".

## Runner and CI

**Last lines.** `scripts/checks.mjs` prints one of these last lines:
- `CI passed: steps 0–18.` (computed from the list length; the runner file is not edited)
- `CI failed at <id> (exit <code>).`
- `CI interrupted at <id>.`

Everything else is as in 005.

**Ctrl-C and signals on Windows** (owner answer OQ2 a). A Windows-only test proves the
interrupted line, exit 130 and the clean-up (task T049). If Windows cannot be driven that way from a
test, this section records the limit, with the evidence, instead.

**The `constraints` entry alone.** A subset run adds no `needs`, so
`node scripts/checks.mjs constraints` after a source change reads "could not run" (stale build)
until the API is built again (`contracts/constraints-check.md`). The generated files under
`apps/api/src/generated/` do not count, so running it right after `pnpm gen:api` is fine.

**Step-list test** (`shell-ci.e2e.test.ts`). The expected sequences become:

| Case | Expected steps |
| --- | --- |
| green | `[0..18]` |
| failing unit test | `[0..13, 18]` |
| missing Docker | `[0, 18]` |

The ids in the step headers equal the 18 ids above.

**Root script aliases:**
- `typecheck` runs build-contracts, typecheck-api, app-loads, generated-current and typecheck-web.
  It is unchanged and does not run `constraints`.
- `lint` runs lint.
- `test` runs unit-tests.

**The `constraints` entry:**
- It names no tool beyond `node` and `pnpm`.
- It needs no Docker.
- It runs on Windows.

## Lint configuration (`eslint.config.js`)

The blocks come in this order:
1. The global ignores, as in 005.
2. typescript-eslint's recommended configs, mapped onto
   `**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}`.
3. `...ds.scoped('apps/web/src', { ignores: ['apps/web/src/generated/**', 'apps/web/src/**/*.test.*', 'apps/web/src/**/tests/**'] })`.
4. `...arch.configs.recommended`.
5. The exceptions, each one written as `arch.exception({ rule, files, reason })`. A block written by
   hand that sets a rule to off or to a warning fails as `silencing` (FR-003,
   `contracts/lint-rules.md`).

**What `arch.configs.recommended` now includes:**
- The typed block for `apps/api/src/**/*.ts` (`projectService`), with `arch/tenant-access` and the
  five `no-unsafe-*` rules.
- The `arch/primitive-location` block.
- The style-sheet block for `apps/web/src/**/*.css` with `arch/no-silencing`.
- `arch/no-silencing` on the root `eslint.config.js` now also reports exception blocks written by
  hand.

**The standing exception:**

```js
arch.exception({ rule: 'ds/no-text-direction', files: ['apps/web/src/i18n.ts'], reason: 'sets the document direction from the language' })
```

## Packages and pins

**`template.json`:**
- `"version": "5"`
- `"designSystem": "0.3.0"`
- `"checks": "0.2.0"`
- `"primitives": "0.2.0"` and `"webPrimitives": "0.1.0"`, unchanged.

**`apps/api/package.json`:** gains `"@electric-sql/pglite": "0.4.6"` in `devDependencies`.

**The vendored files:**
- `vendor/codebase/codebase-checks-0.2.0.tgz` replaces 0.1.0.
- The four `vendor/design-system/*-0.3.0.tgz` replace 0.2.0.

**Pinned by `template-versions.test.ts`:**
- The versions above.
- The 18 entries, and `notBuilt` exactly as above (no entry of spec `005b`).
- The PGlite version.
- The PostgreSQL major version that PGlite embeds equals the major version of the compose
  database image (17).

## Upgrades

Apps generated from version 4 are not upgraded. `codebase verify` runs them with their own
17-entry list.
