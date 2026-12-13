# Stack and runtime requirements

This file is identical for every benchmark task. Read it together with `TASK.md`.

## Stack

Build a TypeScript business web app with this stack:

- TypeScript with `strict: true` everywhere; pnpm as package manager
- Backend: NestJS (modular monolith) owning business rules, authorization and data access
- Database: PostgreSQL; data access with Drizzle ORM and drizzle-kit migrations
- Validation: Zod, shared by server operations and forms
- API: REST + OpenAPI, with a generated TypeScript client used by the web app
- Web: React + Vite single-page app, TanStack Query, React Router
- Styling: Tailwind; UI must support right-to-left (Arabic) where the task asks for it
- Tests: Vitest for unit tests, Playwright for end-to-end tests
- Delivery: Docker, one image for the app

## Repository requirements

- `package.json` at the repository root with these scripts:
  - `pnpm typecheck` — type-checks the whole app, non-zero exit on errors
  - `pnpm test` — runs the project's own automated tests, non-zero exit on failure
- Commit `pnpm-lock.yaml`; installs run with `pnpm install --frozen-lockfile`.

## Runtime requirements

- `docker compose up -d --build` from the repository root starts the complete app, including its
  database, with no manual steps. Migrations run automatically on start.
- Existing data must survive `docker compose down` and `docker compose up -d --build` of a new version.
- Read these environment variables at start:

  | Variable | Meaning |
  | --- | --- |
  | `APP_PORT` | Host port where the whole app (web UI and its API) is served |
  | `APP_BASE_URL` | Public URL of the app, used in links inside emails |
  | `SMTP_HOST`, `SMTP_PORT` | Where outgoing email is sent (no authentication, no TLS) |

- Only the app port may be published to the host. Do not publish the database or other service
  ports; other apps may be running on the same machine.
- `GET {APP_BASE_URL}/health` returns HTTP 200 once the app is ready.
- No pre-seeded accounts: a first user signs up through the UI.

## Common UI vocabulary

Every app uses exactly these visible labels for accounts, in addition to the labels in `TASK.md`:

| Purpose | Label |
| --- | --- |
| Sign-up page link and heading | "Sign up" |
| Sign-up fields | "Name", "Email", "Password", "Organization name" |
| Sign-up submit button | "Create account" |
| Sign-in page link, heading and submit button | "Sign in" |
| Sign-out action | "Sign out" |
| Shown when a user opens something they may not access, or that does not exist | "Not found" |

Form fields must have accessible labels matching the text above.
The labels in TASK.md are used the same way: a form field is labelled with its label (a <label> tied to the field, or aria-label), the title of each list screen is a heading with its label, and an action is a link or button named with its label; a selection checkbox is named with the "Select" label.

## Boundaries

- Work only inside this repository.
- Use only package registries, the model API, and the SMTP host above as network services.
