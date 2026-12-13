# Work log: 003 App Shell and Workspace

## Resume note

- **State (2026-12-08)**: Implementation done: 54 of 57 tasks. Open are the OWNER tasks only:
  T041 (GitHub repository and hosted CI run), T055 (timed setup from the READMEs) and T056 (hours
  log). All checks passed: 117 toolkit unit tests, 14 shell unit tests, 26 shell end-to-end tests,
  Semgrep 0 high, jscpd 0 clones. Evidence is in `evidence.md`.
- **Running the end-to-end tests**: in WSL, run
  `bash scripts/sync-wsl.sh && cd ~/codebase-kit && pnpm exec vitest run --config vitest.e2e.config.ts <file>`,
  with nvm Node 24 and `LD_LIBRARY_PATH=$HOME/.local/pw-libs/root/usr/lib/x86_64-linux-gnu` for
  Playwright. Scratch shells go to `~/t003-e2e`, which the tests recreate.
- **How to resume**: run `/speckit-implement` for 003 and continue at the first unticked task in
  `tasks.md`. A task is ticked only after its check passed. Evidence rows are in `evidence.md`.
- **Environments**:
  - The Windows tree is the source of truth.
  - Toolkit unit tests run on Windows: Node 24.21, pnpm through the `packageManager` field.
  - Docker and shell end-to-end tests run in WSL Ubuntu: Node 24.18 via nvm, Docker 29. They run
    in a synced copy at `~/codebase-kit`, made with `scripts/sync-wsl.sh`. The copy never holds the
    only version of anything.
- **Leave alone**: the owner's other local containers, spec 002 files, and `~/t031`, `~/bench-kit*`.

## Decisions

| Date | Decision | By |
| --- | --- | --- |
| 2026-12-08 | Started before G0; the implementation block was lifted the same day (T001) | Owner |
| 2026-12-08 | D1 = A (pnpm workspaces + dependency-cruiser), D2 = A (React + Vite SPA), D5 = A (toolkit repository) | Owner |
| 2026-12-08 | P1–P6 approved and applied; constitution v1.1.0 → v1.2.0 (T003) | Owner |
| 2026-12-08 | No other design system exists anywhere; keep the starter set (T002) | Owner |
| 2026-12-08 | Local dev database through a compose override on 127.0.0.1 (U1 = B); `WEB_DEV_PORT` variable (L1 = B) | Owner |
| 2026-12-08 | TypeScript 6.0.3 for the toolkit and the shell, not the 7.0.2 of the reference apps: typescript-eslint 8.75 supports TypeScript below 6.1 only (TS 7 has no JS API), and ESLint is in the constitution's Quality row | Agent |
| 2026-12-08 | Design-system packages import with `.js` paths so their emitted `.d.ts` files resolve for consumers; tests and the CLI keep `.ts` paths (Node type stripping) | Agent |
| 2026-12-08 | The app fails fast when the database is unreachable at start: about 30 s of retries, then exit 1 with a message naming DATABASE_URL (password masked). The container is then `exited`, never healthy; quickstart V4 is worded to match | Agent |
| 2026-12-08 | Semgrep medium kept: the template's pnpm-workspace.yaml has no explicit minimumReleaseAge (the rule wants 7 days; the spec 002 reference apps chose pnpm's default because 7 days rejects recent releases in this toolchain). Owner question | Agent |
| 2026-12-08 | T005/T010 run on Windows in this repository's `benchmark/`, not in WSL. Its `node_modules` were installed by Windows pnpm 12.8.1, so WSL cannot run them. The point of analysis I2 (check the repository tree, not `~/bench-kit`) still holds | Agent |

## Timeline

| Date | Event |
| --- | --- |
| 2026-12-08 | Specify, plan, tasks, two analysis runs, owner answers; implementation started |
| 2026-12-08 | Phases 1–2: toolkit workspace, CLI (57 tests), design-system packages and release |
| 2026-12-08 | Phases 3–7: template, lockfile, end-to-end tests in WSL (26/26 on the final template) |
| 2026-12-08 | Polish: Semgrep and jscpd evidence, README, follow-ups, cleanup; 54/57 done, OWNER tasks open |

## Effort log (OWNER, T056)

| Date | Hours | What |
| --- | --- | --- |

## Follow-ups for later specs (T054)

| Spec | Follow-up |
| --- | --- |
| 004 | Replace the hand-written health controller (`apps/api/src/health.controller.ts`) and the start page's `fetch('/api/health')` with a generated operation and client (plan, Complexity Tracking). Add the first entity migrations to `apps/api/drizzle/`, and a `drizzle.config.ts` once a schema exists. |
| 005 | Add dependency-cruiser and the architecture rules to the shell (decision D1). Make rule 8 a verified check: the starter `no-restricted-syntax` selectors miss CSS files and `style={{…}}` objects. Decide the rule 5 status of the health call. Add `codebase verify`, jscpd and Semgrep to the shell's CI (`scripts/ci.sh`). |
| 006 | Add Testcontainers integration tests with the first tables, and the empty and no-permission screen states (constitution v1.2.0, Principle V) on the first data screens. |
| 010 | Decide whether drift checks cover `vendor/design-system/*.tgz`. The frozen-lockfile install already rejects an edited `.tgz` (T051). |
| Toolkit | The shell image installs dev dependencies too (one-stage build, as in the reference apps). A slimmer production stage is a later optimization, not needed by 003. |
