# Auction house

Online auctions with live bidding. Each auction house signs up for its own private space; its owner
adds auctioneers and bidders, who set their password from an emailed link.

An auction moves Draft → Published → Live → Closed. Bidders bid while it is live: the first bid
must reach the starting price, each later one must beat the highest bid by the bid increment, and
bids on one auction are handled one at a time. Outbid bidders and winners are told by email. A live
auction closes by itself once its end time has passed.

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
