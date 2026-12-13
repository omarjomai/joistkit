# Candidate catalog

The CV catalog of a recruitment agency that places housekeepers with families. Agency staff add
candidates, find them with search and filters, mark several as Reserved or Available at once and
hire them, in English or Arabic (right-to-left). Each agency signs up for its own private space;
the user who signs up owns it.

## Run

```bash
docker compose up -d --build     # app on http://localhost:3000 (APP_PORT to change it)
```

The app sends no email, so it ignores `SMTP_HOST` and `SMTP_PORT`. When `APP_BASE_URL` is https,
the session cookie is marked Secure.

## Develop

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm gen:api        # after changing packages/contracts: regenerate the OpenAPI document and web client
pnpm db:generate    # after changing apps/server/src/db/schema.ts: create a migration
```

| Package | Contents |
| --- | --- |
| `packages/contracts` | Zod schemas and the list of API operations; source of the OpenAPI document |
| `apps/server` | NestJS API, Drizzle with PostgreSQL; serves the built web app |
| `apps/web` | React + Vite app using the generated API client; English and Arabic texts in `src/i18n.ts` |

## Rules worth knowing

- New candidates are Available. "Hire" on a candidate's page sets Hired, which is final.
- Bulk actions ("Mark as reserved", "Mark as available") change every selected candidate in one
  request. Hired candidates cannot be selected; one hired in another session after it was selected
  is skipped, and the screen says how many were updated and skipped. A request that names a
  candidate the agency does not have (another agency's, or none) answers 404 "Not found" and
  changes nothing.
- Search (part of the name, any case) and the filters (nationality, minimum years of experience,
  status) combine; "Clear filters" shows every candidate again.
- The language is saved on the user and applied at sign-in. Account screens and labels (Sign in,
  Sign out, Not found, ...) stay in English.
