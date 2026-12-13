# Contract: HTTP exposure, API description and generated client

## Routes

| Operation | Route |
| --- | --- |
| `kind: 'query'` | `GET /api/<module>/<operation-kebab>`. The input comes from the query string (flat objects only; misuse is a start-time error) |
| `kind: 'command'` | `POST /api/<module>/<operation-kebab>`, with a JSON body |
| `http: { method, path }` set | that method and path. Routes must be unique (start-time check) |
| system health | `GET /api/health`: `public`, query. Success is 200 `{ "status": "ok", "database": "ok" }`; an unreachable database or unfinished migrations give 503 `unavailable` |

Success status: 200 for queries and commands that return a value, 204 for an output of
`z.void()`. Errors use the body and status codes in data-model.md, "Error outcome".

## API description

The file is `apps/web/src/generated/openapi.json`, OpenAPI 3.1:
- one path entry per operation, and `operationId` = `<module>.<operation>`;
- schemas from `z.toJSONSchema` (input `io: 'input'`, output `io: 'output'`);
- `security: []` for public operations, and an `x-codebase-policy` extension naming the permission
  of the others;
- keys sorted and indentation fixed, so the output is byte-stable.

## Generated client

The file is `apps/web/src/generated/api.ts`. It holds the types from `openapi-typescript`, and
`createApiClient(baseUrl = '')`, which returns an `openapi-fetch` client typed by those types. Web
code calls `api.GET('/api/notes/list-notes', { params: { query } })` or
`api.POST(..., { body })`. A wrong path, wrong input or undeclared output field fails
type-checking (misuse cases k and l). There is no other way to reach the API from web code. Spec
005 turns "no direct request calls" into an ESLint ban (rule 5).

## Generator: `codebase-gen`

| Command | Does | Exit |
| --- | --- | --- |
| `codebase-gen` | Writes `openapi.json`, `api.ts` and `apps/api/src/generated/schema.ts` from the built app root (`apps/api/dist/app.js`). Runs in `apps/api`; the paths are options with these defaults | 0; 1 if the app root does not load or fails its checks |
| `codebase-gen --check` | Regenerates in memory and compares with the files | 0 if equal; 1 naming each stale file |

In the shell: `pnpm gen:api` builds the API and runs `codebase-gen` in `apps/api`. `pnpm typecheck`
builds the API and runs `codebase-gen --check` first, so CI keeps steps 0–9.
