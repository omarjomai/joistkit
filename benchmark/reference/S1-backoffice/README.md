# Association back office

Volunteers, activities and team members of a non-profit association. Each association signs up
for its own private space; its owner invites colleagues as coordinators or viewers.

## Run

```bash
docker compose up -d --build     # app on http://localhost:3000 (APP_PORT to change it)
```

Outgoing email goes to `SMTP_HOST:SMTP_PORT` (default `host.docker.internal:1025`).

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
| `packages/contracts` | Zod schemas, role permissions and the list of API operations; source of the OpenAPI document |
| `apps/server` | NestJS API, Drizzle with PostgreSQL; serves the built web app |
| `apps/web` | React + Vite app using the generated API client |
