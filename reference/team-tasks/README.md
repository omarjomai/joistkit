# Team tasks: reference app #1

Joistkit's first reference app (roadmap 001, spec 006): a team task manager built by hand with the
Joistkit primitives, from which spec 009 extracts the `auth`, `organizations`, `members-roles`,
`invitations` and `notifications-email` modules. Spec 006 builds its identity and tenancy half:
sign-up and sign-in with sessions in the app's own database, organizations with owner and member
roles, email invitations, and the isolation test suite. Design: `specs/006-ref-app-identity-tenancy/`
in the toolkit repository. It lives in the toolkit's `reference/` folder but never imports toolkit
source: it uses the vendored packages like any app.

What is built (spec 006):

| Module (`apps/api/src/`, `apps/web/src/`) | What it does |
| --- | --- |
| `auth` | sign-up (with an organization, or from an invitation), sign-in with a per-email throttle, sessions in an HttpOnly cookie (30 days, renewed on use, at most 400 days), sign-out; pages sign-up, invited sign-up, sign-in |
| `organizations` | the organization (name, slug), created at sign-up; the organization page |
| `members-roles` | memberships with owner and member roles, the actor resolver (which organization a request acts in), member list and page, remove, leave; an organization always keeps an owner (operations and database triggers) |
| `invitations` | invite by email, resend, list, view, revoke, preview and accept by the link's secret (only its hash is stored); pages |
| `notifications-email` | sends the invitation email through SMTP (Mailpit in development and CI) |

The header and the sign-in guard are app wiring in `apps/web/src/header.tsx`. Changing a member's
role and an organization switcher in the header are not built (size cuts of spec 006).

Run it: `pnpm install`, `pnpm db:up` (PostgreSQL and Mailpit, whose inbox is at
http://localhost:58025), `pnpm db:migrate`, `pnpm dev`; or the whole app in containers with
`docker compose up --build` (http://localhost:3000). The app needs `SMTP_URL` and `APP_URL`
(`pnpm dev` and `compose.yaml` set local ones). Tests that need a real PostgreSQL (`*.db.test.ts`)
run with Docker: `pnpm exec vitest run --config vitest.db.config.ts` (the `module-tests` and
`isolation` checks); the end-to-end flows read the invitation email through Mailpit's HTTP API.

The rest of this file is the template's guide.

## Team Tasks

`team-tasks` is a `web-business` app shell created by `joist new`. It has an API (NestJS and
PostgreSQL with migrations) built from the Joistkit composition primitives, a React + Vite web app
in English and Arabic (RTL) that reaches the API only through a generated client, one container
image, and CI. It builds and runs without the Joistkit.

## Prerequisites

| Tool | Version | Used for |
| --- | --- | --- |
| Node.js | 24 or newer | everything |
| pnpm | 12.8.1, through `corepack enable` (the `packageManager` field pins it) | install and scripts |
| Docker Engine with Compose v2 | any current version | `db:up`, the container run, CI |
| Playwright Chromium | from `pnpm exec playwright install chromium`, plus its system libraries | `test:e2e` |
| Semgrep | 1.180.0, from `pipx install semgrep==1.180.0` (not an npm package) | the security scan in CI |

The security scan's rule set is not part of the app shell: download it once with
`pnpm security:rules` (it needs network access). It writes `config/semgrep-rules.yml` from six
packs of the public Semgrep registry. The rules are Semgrep's, under the Semgrep Rules License,
which allows your own internal use but not redistributing them. Keep the file in this app's
repository, so every run scans with the same rules, and run the command again to update them. If
the repository is public, add the file to `.gitignore` instead: CI then downloads it on each run.

`pnpm install` needs network access, or a pnpm store that already holds every package in
`pnpm-lock.yaml`. Creating the shell with `joist new` works offline.

## Steps

Each step exits non-zero on failure.

| Step | Command |
| --- | --- |
| Install | `pnpm install --frozen-lockfile` |
| Type-check (also checks that the generated client is up to date) | `pnpm typecheck` |
| Regenerate the API description and web client after changing an operation | `pnpm gen:api` |
| Lint (includes the design-system rules and the architecture rules) | `pnpm lint` |
| One check of the list, or several | `node scripts/checks.mjs <id>...` (`--list` shows them all) |
| Download the security scan's rule set (once; again to update it) | `pnpm security:rules` |
| Unit tests | `pnpm test` |
| Build | `pnpm build` |
| Start the local development database (127.0.0.1 only) | `pnpm db:up` |
| Run locally (API on `APP_PORT`, web on `http://localhost:5173`) | `pnpm dev` |
| Apply migrations once | `pnpm db:migrate` |
| Run as containers (app and database) | `docker compose up -d --build` |
| Stop the containers, keeping data | `docker compose down` |
| End-to-end test against a running app | `pnpm test:e2e` |
| The whole CI sequence, locally | `pnpm ci:local` (same as `bash scripts/ci.sh`) |

The CI workflow in `.github/workflows/ci.yml` runs `bash scripts/ci.sh`, so CI and the local run
cannot drift apart. Every check is an entry of `joist.checks.json`, the app's one list of checks:
CI runs the entries in order and stops at the first failure, and the root scripts `typecheck`,
`lint` and `test` run their entries, so each command exists once. CI starts its containers in its
own compose project (`team-tasks-ci`) on port 3100, so an app you started with
`docker compose up` keeps running and its database is never touched. Only one CI run fits on a
machine at a time; if port 3100 is taken, the `up` step fails and names the port. CI writes its
reports to `.joist/`, which is not committed.

## Architecture checks

Each architecture rule that this app can break is a check in `joist.checks.json`. A check fails
CI with the rule number, the file and the line.

| Rule | What fails | Check | Configured in |
| --- | --- | --- | --- |
| 1 | A module imports another module other than through its `server/public.ts` or `web/public.ts` | `boundaries` | `.dependency-cruiser.cjs` |
| 3 | An operation without a policy, also behind a type-suppression comment or a cast | `typecheck-api`, `app-loads` | the type of `defineOperation` |
| 4 | An operation that lets one organization's people read or change another organization's data, or an operation with no isolation case (no exemption either); a role allowed or refused against the permission matrix | `isolation` (Docker) | `apps/api/test/isolation.db.test.ts` (one case per operation), `apps/api/test/permissions.db.test.ts` |
| 5 | A stale generated file; a request call or request library in web code; a hand-written route or controller; an API type declared in a page; web code (tests too) importing server source | `generated-current`, `lint`, `boundaries` | `eslint.config.js`, `.dependency-cruiser.cjs` |
| 6 | A web module importing a value (not a type) from the generated client or a request library; a page file holding code of its own | `lint`, `boundaries` | `eslint.config.js`, `.dependency-cruiser.cjs` |
| 7 | Server module code importing the HTTP framework, the network layer or UI code | `boundaries` | `.dependency-cruiser.cjs` |
| 8 | Hex colors, arbitrary values and left/right directions in class names and strings of web code | `lint` | the design-system lint config |
| 9 | A duplicated block of at least 50 tokens and 5 lines (in practice 6) | `duplication` | `.jscpd.json` |
| 10 | A high-severity finding of the app's rule set (`config/semgrep-rules.yml`, from `pnpm security:rules`); lower ones are listed only | `security` | `.semgrepignore` |
| — | A comment or file that switches a check off (lint disable comments, the duplication tool's ignore markers, the scanner's ignore comments, a scan-ignore file or a lint config file below the root) | `lint`, `silencing` | — |

Exceptions go into the check configuration, where review sees them, never into comments: a config
block in `eslint.config.js` that turns a named rule off for named files, a `pathNot` in
`.dependency-cruiser.cjs`, an `ignore` entry in `.jscpd.json` or a path in the root
`.semgrepignore`, each with a comment that says why.

A module may import another module only through its public entries: `server/public.ts` on the
server side and `web/public.ts` on the web side (create the file when another module first needs
something). The files directly under `apps/api/src` and `apps/web/src` are the app's wiring and may
import module internals. Tests under `test/` folders (`apps/*/test/` and a module's `tests/`) are
exempt from the request, route, page-type and page-content rules; tests next to source files are
not. `pnpm test` runs every `*.test.ts(x)` file in all of these places, except tests on a real
database (`*.db.test.ts`), which start PostgreSQL with Testcontainers: the `module-tests` and
`isolation` checks run them (`pnpm exec vitest run --config vitest.db.config.ts` runs them all).

Known limits: the import rules and the request and route rules work from lists of library names and
code patterns, so an unlisted library or an aliased call can pass; the line of an import finding is
looked up and can be approximate; rule 8 does not yet check style objects and style sheets.

## Adding a feature

Business code is written with the primitives from `@joistkit/primitives` (vendored, see Layout),
each in its home location inside a module folder: entities in `server/schema.ts`, permissions with
`can(...)` in `server/policies.ts`, operations in `server/operations/<name>.ts`, events and their
handlers in `server/events.ts`, jobs in `server/jobs/<name>.ts`, and the module itself in
`server/module.ts`. List the module in `apps/api/src/app.ts`. Every operation needs a policy, runs
in one database transaction, and is served under `/api` with no hand-written controller.

Then run `pnpm gen:api`. It writes three files that are never edited by hand:

| File | What |
| --- | --- |
| `apps/web/src/generated/openapi.json` | The API description (OpenAPI 3.1) |
| `apps/web/src/generated/api.ts` | The typed client: `createApiClient()` is the only way web code calls the API |
| `apps/api/src/generated/schema.ts` | Every entity table, for `pnpm --filter @app/api db:generate`, which writes the next migration |

`pnpm typecheck` fails while any of them is stale.

## Adding a page

Screens are composed with the web primitives from `@joistkit/web-primitives` (vendored), in the
module's `web/` folder inside `apps/web/src/<module>/`: pages in `web/pages/<name>.tsx`, slot fills in
`web/slots.tsx`. Each page binds an operation of the generated client to a design-system pattern:

| Primitive | Binds | To |
| --- | --- | --- |
| `defineListPage` | a list query (its rows, the columns to show) | the list pattern, with paging |
| `defineFormPage` | a command (its input fields, listed one by one) | the form pattern; server field errors appear under their fields |
| `defineDetailPage` | a record query (its fields) and commands as actions | the detail pattern |
| `slot` | a component to a page's extension point | the page, without editing it |

Every text is given in English and Arabic (`{ en, ar }`); a missing language is a type error. Pages
show the loading, empty, error and no-permission states by themselves; a state that cannot occur
is recorded in the page's `notApplicable`. List each page (and fill) in `apps/web/src/pages.ts`; it
is then served at its path. A wrong field, a wrong operation or a duplicate path fails
`pnpm typecheck`.

## Environment variables

There are no secrets and no `.env` files. The database credentials (`app`/`app`) are a local
placeholder. The database is never reachable from outside this machine: the container run does
not publish it, and `pnpm db:up` publishes it on 127.0.0.1 only. A real deployment sets its own
`DATABASE_URL` and database password.

| Variable | Default | Used by |
| --- | --- | --- |
| `APP_PORT` | `3000` | The API port in `pnpm dev`; the published host port in the container run |
| `DATABASE_URL` | `postgres://app:app@127.0.0.1:55432/app` (the `db:up` database); compose sets its own | API, migrations |
| `DEV_DB_PORT` | `55432` | `pnpm db:up` (`compose.dev.yaml`) |
| `WEB_DEV_PORT` | `5173` | The web dev server in `pnpm dev` |

If a port is already taken, the error names the variable to change.

## Layout

| Path | What |
| --- | --- |
| `apps/api` | NestJS API: the app root (`src/app.ts`), the `system` module with the public `health` operation (`GET /api/health`), migrations on start, the job worker, serves the built web app |
| `apps/web` | React + Vite web app: the start page, the page list (`src/pages.ts`), and `src/generated/` with the generated client |
| `packages/contracts` | Zod schemas used by the API's operations |
| `vendor/joistkit` | `@joistkit/primitives`, `@joistkit/web-primitives` and `@joistkit/checks` (the architecture checks), pinned by `pnpm-lock.yaml`; do not edit them |
| `vendor/design-system` | The design-system packages (tokens, components, page patterns, lint config), pinned by `pnpm-lock.yaml`; do not edit them |
| `compose.yaml`, `compose.dev.yaml` | The container run, and the local development database |
| `scripts/ci.sh` | The CI sequence: Node.js check, then `scripts/checks.mjs` |
| `joist.checks.json`, `scripts/checks.mjs` | The app's list of checks, and the program that runs it |
| `.dependency-cruiser.cjs`, `.jscpd.json`, `.semgrepignore`, `config/semgrep-rules.yml` (downloaded) | Configuration of the architecture checks |
| `.joist/` | Reports written by the checks; not committed |
