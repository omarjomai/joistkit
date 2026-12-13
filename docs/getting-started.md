# Getting started

This guide creates an app, runs its checks, starts it, and runs `joist verify` on it.

## What you need

| Tool | Version | For |
| --- | --- | --- |
| Node.js | 24 or newer | everything |
| pnpm | the version the app pins (`corepack enable` installs it; on Node.js 25 or newer, run `npm install -g corepack` first) | installing and running the app |
| Docker with Compose v2 | any current version | the local database, containers, `joist verify` |
| Semgrep | 1.180.0 (`pipx install semgrep==1.180.0`) | the security check in `joist verify` and CI |
| Playwright Chromium | `pnpm exec playwright install chromium` in the app | the end-to-end tests |

Only Node.js and pnpm are needed to create the app and run its unit tests.

## 1. Get Joistkit

```bash
git clone https://github.com/omarjomai/joistkit.git
```

The CLI needs no install: Node.js 24 runs its TypeScript source directly. To type `joist` instead
of the full path, add an alias (bash or zsh):

```bash
alias joist="node $PWD/joistkit/packages/cli/src/main.ts"
```

In PowerShell:

```powershell
$JoistMain = "$PWD\joistkit\packages\cli\src\main.ts"
function joist { node $JoistMain @args }
```

The rest of this guide writes `joist`.

## 2. Create an app

Run it in the folder where the app should go. It works offline and installs nothing.

```bash
joist new my-app --profile web-business
```

It prints the folder it wrote. `my-app` gets its own `README.md`, lockfile, Docker files and CI
workflow. It never imports anything from the Joistkit repository.

## 3. Install and check

```bash
cd my-app
pnpm install
pnpm typecheck
pnpm lint
pnpm test
```

`pnpm install` needs network access the first time. `pnpm typecheck` also checks that the generated
API client is up to date. `pnpm lint` runs the design-system rules and the architecture rules.

## 4. Run it

```bash
pnpm db:up        # PostgreSQL in Docker, on 127.0.0.1 only
pnpm db:migrate   # apply the migrations once
pnpm dev          # API on port 3000, web app on http://localhost:5173
```

Open http://localhost:5173. The start page shows whether the API can reach the database. Stop the
dev servers with Ctrl-C, and the database with `docker compose -f compose.yaml -f compose.dev.yaml down`.

## 5. Verify

The security check needs a rule set that Joistkit does not ship (see the [FAQ](faq.md)). Download
it once, in the app's root folder (it needs network access):

```bash
pnpm security:rules
```

It writes `config/semgrep-rules.yml`. Keep it in the app's repository, and run the command again
to update the rules. Then, in the app's root folder:

```bash
joist verify
```

It runs every check in `joist.checks.json`: types, lint, module boundaries, duplication, the
security scan, unit tests, an image build, and the end-to-end tests against the running
containers. It keeps going after a failure and writes `.joist/verify-report.md` and
`.joist/verify-report.json`. Exit status 0 means every check passed. The same list runs in CI
(`pnpm ci:local` runs it locally).

## 6. Add your first module

1. Create `apps/api/src/<module>/server/` with the module's entities, operations and
   `module.ts`, and list the module in `apps/api/src/app.ts`.
2. Run `pnpm gen:api` to regenerate the API description and the web client.
3. Run `pnpm --filter @app/api db:generate` to write the migration for new tables.
4. Add pages in `apps/web/src/<module>/web/pages/` and list them in `apps/web/src/pages.ts`.
5. Add a case for every new operation in `apps/api/test/isolation.db.test.ts`.

[Concepts](concepts.md) explains each part. The reference app in
`reference/team-tasks/` is a complete example.
