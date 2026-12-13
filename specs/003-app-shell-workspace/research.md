# Research: App Shell and Workspace (spec 003)

**Date**: 2026-12-08. Planning only. Nothing was installed, built or run, and no versions were
looked up online. Version pins below come from the spec 002 reference apps
(`benchmark/reference/S1-backoffice`), where this stack already builds and runs together. They are
the starting point, to be re-pinned at implementation time.

Each decision says which owner decision shaped it (**D1**, **D2**, **D5**), or **DS** for "no design
system exists elsewhere". The owner chose option A for D1, D2 and D5 on 2026-12-08.

## R1 – Workspace tooling (D1 = A, owner)

- **Decision**: pnpm workspaces, for both the toolkit repository and every generated shell.
  dependency-cruiser is the boundary tool from spec 005 on. It is not added in 003, because rules 1,
  6 and 7 belong to 005.
- **Rationale**: This is the constitution's stack table, and the benchmark kit and all three
  reference apps already use pnpm 12.8.1. pnpm's strict `node_modules` already blocks imports of
  undeclared packages, and `exports` maps in `package.json` block deep imports. That gives the
  design-system boundary in 003 with no extra tool.
- **Alternatives**: Nx (option B) brings generators and module-boundary lint. Choosing it means a
  constitution amendment, an Nx workspace in every shell, generators in place of the template copy
  (R5), and a different 005 rule design. Turborepo was not considered: it is not in the decision.
- **What option B would have changed**: R5, R7 and the shell layout in `contracts/shell-layout.md` change. The CLI contract
  (`contracts/cli-new.md`) does not.

## R2 – Web framework (D2 = A, owner)

- **Decision**: React + Vite single-page app with React Router and TanStack Query, built to static
  files. The API process serves them, so there is one image and one port. Starting pins: React
  19.3.1, Vite 8.3.4, @vitejs/plugin-react 6.1.2, React Router 8.5.0, TanStack Query 5.104.5.
- **Rationale**: This is the constitution's stack. It needs no server-side rendering runtime, keeps
  the container simple, and matches the benchmark stack, so 014 compares like with like.
- **Alternatives**: Next.js (option B) needs its own server runtime or a second process, changes
  the container (R8) and the start page tests, and needs a constitution amendment.
- **What option B would have changed**: `apps/web`, R8 (image), the start page tests and the design-system components
  (server-component compatibility) change.

## R3 – Design-system location (D5 = A, owner; DS)

- **Decision**: The starter design-system set lives in the toolkit repository as four packages
  under `packages/design-system/`: `@codebase/ds-tokens`, `@codebase/ds-components`,
  `@codebase/ds-patterns` and `@codebase/eslint-config-ds`. They are released together under one
  version. Each exposes only its `exports` entry points.
- **Rationale**: No design system was found (spec Assumptions). v1 allows no registry. One
  repository means one version to keep in step with the template.
- **Scope of the starter set**: only what the shell's start page and the three lint rule kinds
  need. Tokens: semantic colors, type scale and radius, as CSS custom properties plus a Tailwind
  `@theme` mapping. Components: `Heading`, `Text`, `StatusBadge` (loading, ok and error states) and
  `LanguageSwitch`. One page pattern: `SimplePage` (title, actions area, body). Constitution
  v1.2.0 (UI constraints, from proposal P4) makes this set a placeholder that the design-system
  project later replaces.
- **Alternatives**: Its own repository (option B) needs that repository created first, plus a
  pinned-commit fetch in the toolkit's release step. That is the only place B differs: R4 stays
  the same.
- **If DS turns out to exist elsewhere**: R3 shrinks to a thin adapter, or to nothing, and the
  size estimate in the plan drops by about one engineer-day.

## R4 – How the shell receives design-system packages (independent of D5)

- **Decision**: Each release of the design-system set is packed into four `.tgz` files, which are
  stored in the template under `vendor/design-system/`. The shell depends on them with `file:`
  specifiers, and the lockfile records their integrity hashes.
- **Rationale**:
  - The shell installs and builds with the toolkit gone (Principle VI).
  - App source holds no copy of design-system code (FR-022).
  - Editing a vendored package breaks `pnpm install --frozen-lockfile`, so tampering fails CI with
    no extra check (Principle I).
  - `codebase new` only copies bytes, so it stays deterministic.
- **Alternatives**:
  - Copy package folders into the shell as workspace packages: they would be editable, and drift
    is not checked until spec 010.
  - A git dependency on the toolkit repository: the shell would then depend on the toolkit.
  - A private registry: out of v1.
- **Open check at implementation**: confirm that changing one byte of a vendored `.tgz` makes
  `pnpm install --frozen-lockfile` fail. If it does not, add an explicit hash check to `scripts/ci.sh`.
- **Open check at implementation**: `pnpm pack` must produce identical bytes on repeat runs.
  Packing runs once per release on the maintainer's machine, so the shell's determinism does not
  depend on it, but release reproducibility does. Fallback: normalize the tar entries (fixed
  mtime, sorted) in the release script.

## R5 – Template mechanism (D1-dependent)

- **Decision**: The template is a plain file tree in `templates/web-business/` plus
  `template.json` (template version and the list of files that get substitution). `codebase new`
  copies the tree and replaces two placeholders in that list of files:
  - `__APP_NAME__`: the validated name;
  - `__APP_TITLE__`: the name in title case, used on the start page and in the README.

  All other files are copied byte for byte. There is no templating engine.
- **Rationale**: This is the smallest mechanism that meets FR-004. Template files stay valid
  source that the toolkit can type-check and test directly.
- **Name-independent lockfile**: workspace packages use fixed names (`@app/api`, `@app/web`,
  `@app/contracts`), as the reference apps do. The app name appears only in display text, the
  README, the compose project name and the image name.
- **Open check at implementation**: confirm the committed `pnpm-lock.yaml` does not contain the
  root package name. Fallback: fix the root package name to `app`.
- **Lockfile upkeep**: a maintainer script generates a shell into a scratch folder, runs `pnpm
  install`, and copies the lockfile back into the template. It runs only when a dependency pin
  changes.

## R6 – CLI runtime (independent)

- **Decision**: `packages/cli`, written in TypeScript with erasable syntax and run directly by
  Node.js 24 type stripping, the same way the benchmark harness runs. It uses only the Node
  standard library: `node:util` `parseArgs`, `node:fs` and `node:path`. Run it as `node
  <toolkit>/packages/cli/src/main.ts new <app> --profile web-business [--json]` from the folder where
  the app should be created. The toolkit's root `package.json` has no `codebase` script: run through
  pnpm, the working folder would be the toolkit, and the app would be created inside it (analysis
  I4).
- **Rationale**: With no runtime dependencies, the CLI works offline and right after checkout,
  with no install step (FR-006). It also needs no build step and no global install.
- **Alternatives**: commander or yargs, rejected as unneeded dependencies. Publishing a bin to a
  registry is out of v1.
- **Writing safely**: generate into a sibling temporary folder, then rename it to the target in
  one step. On failure or Ctrl-C, remove the temporary folder. Text files are written with LF
  endings whatever the checkout's line endings. No generated file relies on an executable bit:
  scripts are called as `bash scripts/ci.sh`.

## R7 – Toolkit repository layout (D1-dependent)

- **Decision**: The toolkit lives at the repository root, next to `benchmark/`:
  - root `package.json`;
  - root `pnpm-workspace.yaml` listing `packages/cli` and `packages/design-system/*` only;
  - `templates/web-business/`, which is not a workspace member.

  `benchmark/` keeps its own `pnpm-workspace.yaml` and lockfile and is not listed, so the spec 002
  kit is untouched.
- **Rationale**: Codebase is this repository. pnpm resolves the nearest `pnpm-workspace.yaml`
  upward from the current folder, so commands run inside `benchmark/` keep using the benchmark
  workspace.
- **Check at implementation**: run the benchmark's `typecheck` and `test` before and after the
  root workspace is added. Results must be identical. `sync-kit.sh` copies only `benchmark/`.

## R8 – Shell runtime and container (D2-dependent)

- **Decision**:
  - **API**: NestJS 12.2.0 on Express. It serves `/api/*`, the built web files, and an SPA
    fallback for every other path.
  - **Database access**: Drizzle ORM 0.45.4 with `pg` 8.23.1. `drizzle-kit` 0.31.11 generates
    migrations from spec 004 on.
  - **Migrations**: the Drizzle migrator runs before `listen()`. With an empty migrations folder it
    only creates its bookkeeping table (FR-013).
  - **Image**: one image from `node:24-alpine`, pinned by digest, as in the reference apps. It runs
    as user `node` and has a `HEALTHCHECK` against `/api/health`.
  - **Compose**: PostgreSQL 17-alpine, pinned by digest, with a named volume. It publishes only
    `APP_PORT`. The compose project name is the app name.
  - **Local development database** (spec FR-011, analysis U1 = B): `compose.dev.yaml` is an
    override used only with `pnpm db:up` (`docker compose -f compose.yaml -f compose.dev.yaml up -d
    db`). It publishes the database on `127.0.0.1:${DEV_DB_PORT:-55432}` and nothing else. `pnpm
    dev` then runs the migrator and the API and web dev servers against
    `postgres://app:app@127.0.0.1:55432/app`. CI and the container run never load this file.
  - **Database credentials**: user, password and database are all `app`, a documented local
    placeholder rather than a secret. The database is unreachable from outside the host, because
    it is published nowhere in the container run and only on 127.0.0.1 in the dev override. A real
    deployment sets `POSTGRES_PASSWORD` and `DATABASE_URL` itself.
  - **Environment variables**: `APP_PORT` (default 3000), `DATABASE_URL` (set by compose; the
    local default above for `pnpm dev`) and `DEV_DB_PORT` (default 55432, dev override only).
    There are no secrets and no `.env` file; the README lists the variables.
  - **Port in use** (spec Edge Cases, analysis G3): if `listen()` fails with `EADDRINUSE`, the API
    exits with a message naming `APP_PORT` and the port it tried.
- **Health contract**: `GET /api/health` returns 200 with `{ "status": "ok", "database": "ok" }`
  only when a `select 1` succeeds and the migrator has finished. Otherwise it returns 503 with
  `"status": "unavailable"`. The response schema is a Zod schema in `@app/contracts`, which the API
  and the start page share. This is the only shared code, so the shared area has a real consumer.
- **Database down at start**: the migrator fails, the process exits non-zero with a message naming
  `DATABASE_URL`, and compose shows the container as unhealthy. Every migration runs in a
  transaction, so nothing is left half-applied.

## R9 – Start page, i18n and RTL (D2-dependent)

- **Decision**: One start page built from `SimplePage`, `Heading`, `StatusBadge` and
  `LanguageSwitch`. TanStack Query polls `/api/health`. There is no i18n library: a two-entry
  dictionary (`en`, `ar`), with `lang` and `dir` set on `<html>`, and the choice kept in
  `localStorage`. Layout uses logical utilities only (`ms-`, `pe-`, `text-start`).
- **Local development URL**: `pnpm dev` runs the Vite dev server on `WEB_DEV_PORT` (default 5173,
  `strictPort`), which proxies `/api` to the API on `APP_PORT`. If the port is taken, a check before
  Vite starts exits with a message naming `WEB_DEV_PORT` (spec Edge Cases, owner 2026-12-08). The built app (container run) serves both on `APP_PORT`.
- **Tests**: Vitest with jsdom and Testing Library cover loading, ok and error in both languages,
  checking `dir="rtl"` for Arabic. Playwright e2e covers the healthy page through the container.
- **Alternatives**: i18next or react-intl, rejected as more than two static dictionaries need.

## R10 – Design-system lint rules (independent)

- **Decision**: `@codebase/eslint-config-ds` is an ESLint flat config that uses only the built-in
  `no-restricted-syntax` rule with three selectors over string and template literals in web
  source:
  - **hex color**: `#` followed by 3, 4, 6 or 8 hex digits;
  - **arbitrary utility value**: a class token containing `-[` … `]`;
  - **physical direction utility**: `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`,
    `text-right`, `border-l`, `border-r`, `rounded-l` or `rounded-r`.

  Each message names its rule: `ds/no-hex-color`, `ds/no-arbitrary-value` or
  `ds/no-physical-direction`.
- **Rationale**: No custom plugin is needed, which keeps 003 inside size S. Spec 005 owns rule 8 as
  a verified architecture check and may replace these selectors with a proper plugin.
- **Known gap** (recorded for 005): CSS files and `style={{…}}` objects are not covered.

## R11 – Continuous integration (independent)

- **Decision**: `.github/workflows/ci.yml`, with actions pinned by commit SHA, sets up Node 24 and
  corepack, installs Playwright's Chromium with its system dependencies, then runs `bash
  scripts/ci.sh`. That script is the local CI command (FR-021). It runs, in order:
  0. preflight: Node 24, pnpm 12.8.1 and Docker with compose v2 are present, each failure naming
     the prerequisite and the required version (spec Edge Cases, analysis G1);
  1. `pnpm install --frozen-lockfile`;
  2. `pnpm typecheck`;
  3. `pnpm lint`;
  4. `pnpm test`;
  5. `docker compose build`;
  6. `docker compose up -d`;
  7. wait for healthy (timeout 120 s);
  8. `pnpm test:e2e` against `APP_PORT`;
  9. `docker compose down -v` (in a trap, so it also runs on failure).

  It uses `set -euo pipefail`.
- **Local use**: on the owner's machine the script runs in WSL (as in spec 002), where Playwright
  browser libraries are provided by the existing user-level setup. The README states what the
  browser needs; the script never calls `sudo`.
- **Hosted CI evidence**: needs a repository on GitHub (roadmap 003 exit evidence, as reworded by
  P3). Until one exists, the local run is the evidence. The hosted run (T041) is also the Linux
  evidence for SC-002 (analysis I7).
- **Install-time prerequisites**: the shell's `package.json` declares `engines.node >=24` and
  `packageManager: pnpm@12.8.1`, so pnpm and corepack name the wrong version before installing.

## R12 – Evidence and size

- **Bootstrap evidence (Principle V)**: typecheck, Vitest, Semgrep (no high-severity finding) and
  jscpd over `packages/` and `templates/`, plus the same four over one generated shell. Results go
  in `specs/003-app-shell-workspace/evidence.md`, with commands, exit statuses and dates.
- **Size estimate** (engineer-days):

  | Work | Days |
  | --- | --- |
  | CLI and its tests | 1.0 |
  | Template (API, web, contracts, migrations) | 1.0 |
  | Container, compose, CI script and workflow | 0.75 |
  | Design-system starter set and release script | 1.25 |
  | Shell end-to-end test and evidence | 0.75 |
  | **Total** | **4.75** |

  Roadmap size S is up to 5 days, so the margin is thin. If the design-system starter set grows,
  split it into its own spec before tasks are generated (roadmap SC-003).
