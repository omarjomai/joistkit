# Contract: Generated shell (`web-business`, template version 1)

Covers FR-008 to FR-023 and User Stories 1 to 4. Tags show which owner decision shaped each part
(all option A, 2026-12-08): **[D1]** workspace tooling, **[D2]** web framework, **[D5]** design-system
location, or none.

## Files the shell guarantees

```text
<app>/
├── README.md                     # prerequisites, the one-line steps, env variables
├── package.json                  # [D1] root scripts below; name = <app>; engines.node >=24; packageManager pnpm@12.8.1
├── pnpm-workspace.yaml           # [D1] apps/*, packages/*
├── pnpm-lock.yaml                # [D1] committed, name-independent (research R5)
├── tsconfig.base.json            # strict: true
├── eslint.config.js              # typescript-eslint base (US1) + @codebase/eslint-config-ds on apps/web (US4);
│                                 #   from template version 4 also the arch rules of @codebase/checks, last
├── .gitignore  .gitattributes    # .gitattributes forces LF; from version 4 .gitignore also ignores .codebase/
├── .dockerignore
├── codebase.checks.json          # from template version 4: the app's check list (spec 005), read by
│                                 #   scripts/checks.mjs and by `codebase verify`
├── .dependency-cruiser.cjs  .jscpd.json  .semgrepignore   # from version 4: configuration of the import,
├── config/semgrep-rules.yml      #   duplication and security checks; the frozen security rule set
├── Dockerfile                    # [D2] one image, node:24-alpine@sha256:…, USER node, HEALTHCHECK
├── compose.yaml                  # app + postgres:17-alpine@sha256:…, only APP_PORT published
├── compose.dev.yaml              # override for local development: db only, on 127.0.0.1:${DEV_DB_PORT:-55432}
├── scripts/ci.sh                 # the local CI command, with a prerequisite preflight (research R11)
├── scripts/checks.mjs            # from version 4: runs the entries of codebase.checks.json
├── scripts/wait-healthy.sh       # from version 4: the health wait of CI, unchanged
├── .github/workflows/ci.yml      # calls `bash scripts/ci.sh`; from version 4 installs the pinned Semgrep first
├── vendor/design-system/*.tgz    # [D5 source, delivery independent] 4 packed packages
├── vendor/codebase/*.tgz         # from version 2 the primitives packages; from version 4 also @codebase/checks
├── packages/contracts/           # @app/contracts: health response Zod schema
├── apps/api/                     # [D2 indirectly] @app/api: NestJS, health, migrator, static web
│   ├── src/  test/
│   └── drizzle/                  # migrations folder (empty in template version 1)
├── apps/web/                     # [D2] @app/web: React + Vite start page
│   ├── src/  test/
└── e2e/                          # Playwright: start page shows "API healthy"
```

## Root scripts

Each script exits non-zero on failure.

| Script | Does |
| --- | --- |
| `pnpm typecheck` | Type-checks every workspace package. From template version 4: runs the check-list entries build-contracts, typecheck-api, app-loads, generated-current and typecheck-web through `scripts/checks.mjs` |
| `pnpm lint` | ESLint over the whole shell, with the design-system config on `apps/web`. From version 4: the `lint` entry, which adds the `arch` rules |
| `pnpm test` | Vitest unit tests (API and web). From version 4: the `unit-tests` entry |
| `pnpm test:e2e` | Playwright against `http://localhost:$APP_PORT` |
| `pnpm build` | Builds contracts, API and web |
| `pnpm db:up` | Starts the local development database from `compose.dev.yaml` (127.0.0.1 only) |
| `pnpm dev` | Runs the migrator, then the API (on `APP_PORT`) and the web dev server (on `http://localhost:$WEB_DEV_PORT`, `/api` proxied to `APP_PORT`), against `DATABASE_URL` (default: the `db:up` database) |
| `pnpm db:migrate` | Runs pending migrations once |
| `pnpm ci:local` | `bash scripts/ci.sh` |

Container start: `docker compose up -d --build`. Container stop: `docker compose down`, which keeps
data (`-v` deletes it). The container run and CI never load `compose.dev.yaml`.

## Environment variables

| Variable | Default | Used by |
| --- | --- | --- |
| `APP_PORT` | `3000` | API listen port and the published host port |
| `DATABASE_URL` | `postgres://app:app@127.0.0.1:55432/app` for `pnpm dev`; compose sets its own | API, migrator |
| `DEV_DB_PORT` | `55432` | `compose.dev.yaml` only |
| `WEB_DEV_PORT` | `5173` | Web dev server in `pnpm dev` only |

No secret values, and no `.env` files are generated. The database credentials (`app`/`app`) are a
documented local placeholder: the database is never reachable from outside the host. If
`APP_PORT` is taken, the API exits with a message naming `APP_PORT`; if `WEB_DEV_PORT` is taken,
`pnpm dev` exits with a message naming `WEB_DEV_PORT`.

## HTTP

| Method and path | Response |
| --- | --- |
| `GET /api/health` | 200 `{"status":"ok","database":"ok"}` when the database answers and migrations are done; otherwise 503 `{"status":"unavailable","database":"unreachable"}`. Schema: `@app/contracts` `HealthResponse`. **From template version 2 (spec 004, FR-015):** the public `system.health` operation; 200 is unchanged, and 503 is the standard error body `{"error":{"code":"unavailable","message":"The database is unavailable","retryable":true}}`. |
| `GET /` and any non-`/api` path | The single-page app (`index.html`) |

## Start page

- **Content**: app title (`__APP_TITLE__`), the API status badge, and a language switch.
- **States**: loading (request pending), ok ("API healthy" / "الواجهة البرمجية تعمل"), and error
  (request failed or 503). Error is shown as a state, never a blank page.
- **Languages**: `en` (`dir="ltr"`) and `ar` (`dir="rtl"`) on `<html>`. The choice persists in
  `localStorage`.
- **Building blocks**: `SimplePage`, `Heading`, `StatusBadge` and `LanguageSwitch` from the
  design-system packages. Colors and spacing come from tokens only.

## CI steps (same order locally and hosted)

**Template version 4 and newer** (spec 005, owner-approved change of 2026-12-09):

- Step 0 is the preflight: `scripts/ci.sh` checks that Node.js 24 is there, then
  `scripts/checks.mjs` checks the tools that the entries name (pnpm, Docker with Compose v2,
  Semgrep 1.180.0), each failure naming the tool, the version and how to install it.
- Steps 1 to N are the entries of `codebase.checks.json`, in order. Version 4 has 17: install,
  build-contracts, typecheck-api, app-loads, generated-current, typecheck-web, lint, boundaries,
  duplication, security, silencing, unit-tests, image, up, healthy, e2e, down. Each step header
  reads `== CI step <n>: <title> [<id>]`.
- The first failing step stops the run with a non-zero exit; the `always` entries (`down`) still
  run. The last line is `CI passed: steps 0–17.` or `CI failed at <id> (exit <code>).`; after
  Ctrl-C it is `CI interrupted at <id>.` (exit 130), and the `always` entries still run.
- The container steps run in their own compose project, `<app>-ci`, on port 3100, so an app the
  developer started (project `<app>`, `APP_PORT`) keeps running and its database is never touched.
  They also fix `COMPOSE_FILE` and `E2E_BASE_URL`, so the caller's shell cannot point them
  elsewhere.
  Known limit: one CI or verify run per machine at a time; a taken port 3100 fails the `up` step,
  naming the port.

**Template versions 1 to 3**:

0. Preflight: Node, pnpm and Docker versions, each failure naming the prerequisite and version
1. Frozen-lockfile install
2. Typecheck
3. Lint
4. Unit tests
5. Image build
6. `compose up`
7. Wait for healthy (120 s maximum)
8. e2e
9. `compose down -v`, which always runs

Any failing step stops the run with a non-zero exit, and later steps do not run (step 9 still
runs).
