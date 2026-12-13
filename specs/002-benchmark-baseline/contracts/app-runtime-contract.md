# Contract: Benchmark App Runtime

The authoritative text is `benchmark/stack-profile.md`, copied into every workspace as `STACK.md`.
It is identical for both agents and both conditions, it is part of the frozen task set, and it
describes only what the acceptance harness needs plus the constitution's stack profile; it does
not prescribe code structure. This contract summarizes what it must contain.

## Stack

The `web-business` profile from the constitution: TypeScript strict, pnpm, NestJS backend,
PostgreSQL, Drizzle, Zod, REST + OpenAPI with a generated client, React + Vite SPA, Tailwind with
RTL support where a task requires it, Vitest / Playwright tests, Docker.

## Repository

| Requirement | Why |
| --- | --- |
| `pnpm typecheck` and `pnpm test` scripts at the root | Steps 2–3 of the common check set |
| Committed `pnpm-lock.yaml` | Step 1 installs with `--frozen-lockfile` |

## Runtime

- `docker compose up -d --build` from the root starts the whole app and its database with no
  manual steps; migrations run on start.
- Variables read at start: `APP_PORT` (single host port for UI and API), `APP_BASE_URL` (links in
  emails), `SMTP_HOST` / `SMTP_PORT` (no auth, no TLS; a per-run mail catcher).
- Only the app port is published to the host (concurrent runs share the machine).
- `GET {APP_BASE_URL}/health` returns 200 when ready. No pre-seeded accounts.

## Common UI vocabulary

| Purpose | Label |
| --- | --- |
| Sign-up link and heading | "Sign up" |
| Sign-up fields | "Name", "Email", "Password", "Organization name" |
| Sign-up submit | "Create account" |
| Sign-in link, heading, submit | "Sign in" |
| Sign-out | "Sign out" |
| Inaccessible or missing item | "Not found" |

Task-specific labels come from the task's UI vocabulary (contracts/task-contract.md). The shared
acceptance helpers in `benchmark/tasks/_support/app.ts` rely only on these labels.

## Boundaries

Work only inside the repository; network services limited to package registries, the model API,
and the SMTP host above.
