# Quickstart: validating spec 003

Run these after implementation. The owner lifted the implementation block on 2026-12-08 (see spec
"Gate Exception").

## Prerequisites

- Node.js 24 and pnpm 12.8.1 (through corepack).
- Docker Engine reachable from WSL Ubuntu: the same environment as spec 002.
- Playwright Chromium system libraries available to the user. On the owner's machine, the existing
  user-level library folder from spec 002 is used, with no `sudo`.
- Timings (SC-001, SC-005) are taken on the reference machine with a filled package cache, both as
  defined in the spec Assumptions.

## Scenarios

Each scenario lists the steps, then the expected result.

**V1 – Create (US1, FR-001 to FR-005)**

```bash
cd ~/scratch && node <toolkit>/packages/cli/src/main.ts new acme-portal --profile web-business
```

Expected: exit 0, and the folder `acme-portal/` has every file in
[contracts/shell-layout.md](contracts/shell-layout.md).

**V2 – Local checks (US1)**

```bash
cd acme-portal
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Expected: each command exits 0, with no file edited.

**V2b – Local run (US1 scenario 3, FR-011)**

```bash
pnpm db:up
pnpm dev
```

Expected:

- The database is published on `127.0.0.1:55432` only, and on no other interface.
- The migrator reports nothing pending on a second start.
- The start page at `http://localhost:5173` (web dev server, `WEB_DEV_PORT`) shows the app name and
  "API healthy".
- If `WEB_DEV_PORT` is already in use, `pnpm dev` exits with a message naming `WEB_DEV_PORT`.
- If `APP_PORT` is already in use, the API exits with a message naming `APP_PORT`.

**V3 – Container (US2, FR-017 to FR-019)**

1. Run `docker compose up -d --build`.
2. Wait for the healthy status.
3. Run `curl localhost:3000/api/health`.
4. Run `docker compose ps`.

Expected:

- The health call returns 200 `{"status":"ok","database":"ok"}`.
- Only port 3000 is published.
- After `docker compose down` and `up -d --build`, the app is healthy again, with no new
  migration applied and the volume kept.

**V4 – Database down (US2 scenario 4)**

1. Stop the db service.
2. Restart the app container.

Expected: after about 30 s of retries, the app exits non-zero with a message naming `DATABASE_URL`
(password masked). The container is never healthy: its state is `exited`.

**V5 – Local CI (US3, FR-020, FR-021)**

```bash
bash scripts/ci.sh
```

Expected: steps 0–9 pass in order, the run ends with containers and volume removed, and the exit
code is 0.

**V6 – CI stops on failure (US3 scenario 3)**

1. Make one unit test fail.
2. Run `bash scripts/ci.sh`.

Expected: a non-zero exit at the test step, no image built, and cleanup still run.

**V7 – Start page (US4, FR-014)**

1. Open `http://localhost:3000`.
2. Switch to العربية.
3. Stop the db service so the API reports 503, or stop the app container while the page stays
   open.

Expected:

- The page shows "API healthy".
- In Arabic, `<html dir="rtl" lang="ar">` is set and the text is Arabic.
- With the API stopped, the badge shows the error state.

**V8 – Design-system lint (US4, SC-006)**

1. Add `className="ml-2"`, then `"w-[13px]"`, then `"#ff0000"` to the start page, one at a time.
2. Run `pnpm lint` after each.

Expected: each run fails and names `ds/no-physical-direction`, `ds/no-arbitrary-value` or
`ds/no-hex-color` respectively.

**V9 – Determinism (US5, SC-004)**

1. Generate `acme-portal` into two empty folders, on Windows and in WSL.
2. Hash every file.

Expected: identical hash lists. The `--json` outputs are also identical.

**V10 – Invalid requests (US5, SC-007)**

Run each of these:

- a non-empty target;
- the names `Acme`, `acme portal`, `1acme`, `acme-`, a 51-character name and `con`;
- `--profile mobile`;
- no `--profile`.

Expected: exit codes 4, 3 (six times), 3 and 2, with the matching `error.code`, and zero files
written for every case.

**V11 – Toolkit gone (SC-008)**

1. Move the toolkit folder away.
2. Run V2 and V3 in a fresh shell.
3. Run `grep -r codebase` over the image's `/app` folder, excluding `@codebase/ds-*` package names.

Expected: V2 and V3 pass, and the search finds no reference to the toolkit's path or CLI.

**V12 – Hosted CI (SC-003, operator)**

1. Push a fresh shell to a new GitHub repository.

Expected: the workflow passes on its first run. Until a repository exists, V5 is the evidence
(roadmap 003 exit evidence, as reworded by P3). This run is also the Linux evidence for SC-002.

## Evidence

Record each scenario's command, exit status and date in `specs/003-app-shell-workspace/evidence.md`.
Also record the bootstrap evidence (typecheck, tests, Semgrep, jscpd) for `packages/`,
`templates/` and one generated shell.
