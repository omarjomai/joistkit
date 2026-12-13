---

description: "Task list for 003 App Shell and Workspace"
---

# Tasks: App Shell and Workspace (`codebase new`)

**Input**: Design documents from `specs/003-app-shell-workspace/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. The spec requires them: FR-014 and FR-015 (shell tests), SC-004 and SC-007
(CLI behaviour), and constitution Principle V. Within each phase, test tasks come before the code
they cover.

**Organization**: Tasks are grouped by user story. All paths are relative to the repository root.
Commands that need Docker or Playwright run in WSL Ubuntu, as for spec 002.

## Markers

- **OWNER**: only the project owner does this task. An agent must not do or simulate it. The
  agent may prepare files the owner asks for.
- **G0 block**: tasks T005 onward waited for T001. 003 was started before G0 by owner decision on
  2026-12-08, and the owner lifted the implementation block the same day (T001 done). T004 creates
  documents only and was never blocked (analysis I6).
- **→0NN**: a later spec changes or extends this result. Build only what this task says. Do not
  build the later spec's part here.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: the user story the task belongs to (US1–US5)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Lift the gate, confirm inputs, and create the toolkit workspace without disturbing
`benchmark/`.

- [X] T001 OWNER: record G0 as passed in the Gate Log of `specs/001-v1-roadmap/spec.md`, or state
  in writing that the 003 implementation block is lifted. This is the G0 block: tasks T005 onward
  wait for it. Done 2026-12-08: the owner lifted the block in writing. It is recorded in the spec's
  Gate Exception and in the roadmap Revision Log. G0 itself stays open.
- [X] T002 OWNER: confirm that no design system exists elsewhere (another folder, a remote
  repository or design files), and record the answer in
  `specs/003-app-shell-workspace/work-log.md`. If one exists, stop and re-plan research R3, which
  removes T018–T021. Done 2026-12-08: the owner confirmed that no design system exists anywhere
  else, so the starter set stays as planned.
- [X] T003 OWNER: decide proposals P1–P6 in `specs/003-app-shell-workspace/spec.md` (apply, change
  or reject each one). An agent then edits only what was approved. Done 2026-12-08: all six were
  approved and applied as documentation edits:
  - P1–P3 in `specs/001-v1-roadmap/spec.md`;
  - P4–P6 in `.specify/memory/constitution.md`, v1.1.0 → v1.2.0, with a Sync Impact Report.
- [X] T004 Create `specs/003-app-shell-workspace/work-log.md` (decisions, timeline, effort log,
  follow-ups) and `specs/003-app-shell-workspace/evidence.md` (one row per command: command, exit
  status, date).
- [X] T005 Run `pnpm typecheck` and `pnpm test` in this repository's `benchmark/` folder, not the
  `~/bench-kit` copy, which never sees the root workspace file (analysis I2), before any root
  workspace file exists. Runs on Windows: that `node_modules` was installed by Windows pnpm, so
  WSL cannot run it (work-log decision, 2026-12-08). Record the counts in `specs/003-app-shell-workspace/evidence.md`
  (research R7).
- [X] T006 Create the root `package.json`:
  - private, `packageManager: pnpm@12.8.1`, `engines.node >= 24`;
  - scripts `typecheck`, `test`, `ds:release`, `template:lock`. There is no `codebase` script
    (research R6, analysis I4);
  - dev dependencies TypeScript 6.0.3 (work-log decision: typescript-eslint needs TypeScript below 6.1), Vitest 5.0.3, `@types/node` 24.19.1, React 19.3.1, React
    DOM, jsdom, Testing Library, ESLint and typescript-eslint (plan Technical Context, analysis
    I3).

  Also create the root `pnpm-workspace.yaml`. The workspace lists only `packages/cli` and `packages/design-system/*`,
  never `benchmark/` (research R7).
- [X] T007 [P] Create the root `tsconfig.base.json` (`strict: true`, erasable syntax only) and
  `vitest.config.ts`. Use jsdom for the `packages/design-system/**` tests.
- [X] T008 [P] Create the root `.gitattributes` (`* text=auto eol=lf`, `*.tgz binary`) and
  `.gitignore`.
- [X] T009 Create `packages/cli/package.json` (`@codebase/cli`, version `0.1.0`, no runtime
  dependencies) and `packages/cli/tsconfig.json`.
- [X] T010 Re-run the T005 benchmark checks against the same `benchmark/` folder in this
  repository. Record in
  `specs/003-app-shell-workspace/evidence.md` that the results match T005 exactly. If they differ,
  stop: `benchmark/` must stay untouched.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The CLI core and the design-system starter packages. Every user story needs both.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T011 [P] Write `packages/cli/tests/app-name.test.ts`. Cover every name rule and the
  reserved list in `specs/003-app-shell-workspace/data-model.md`, and the title derivation
  (`acme-portal` → `Acme Portal`).
- [X] T012 [P] Write `packages/cli/tests/args.test.ts`. Cover the options, usage errors, `--help`,
  exit codes 0/1/2/3/4, and the JSON success and failure shapes from
  `specs/003-app-shell-workspace/contracts/cli-new.md`. Check that nothing is read from stdin.
- [X] T013 Implement `packages/cli/src/app-name.ts` (validation plus title derivation) so that T011
  passes.
- [X] T014 Create `packages/cli/src/profiles.ts` (fixed list: `web-business` →
  `templates/web-business`) and `templates/web-business/template.json` (`version: "1"`, the
  `substitute` list, `designSystem: "0.1.0"`).
- [X] T015 Implement `packages/cli/src/main.ts`: `node:util` `parseArgs`, dispatch for `new`,
  `--help`, JSON on stdout only with `--json`, human text on stderr, and the exit codes, so that T012
  passes.
- [X] T016 Write `packages/cli/tests/new.test.ts` against a small fixture template in
  `packages/cli/tests/fixtures/template-mini/`. Cover:
  - placeholder substitution in listed files only;
  - LF output for CRLF input;
  - binary files copied byte for byte;
  - an empty existing target is accepted;
  - a non-empty target is refused with zero files written;
  - a failure injected mid-copy leaves no target folder and no temporary folder.
- [X] T017 Implement `packages/cli/src/new.ts`: validate, copy to a sibling temporary folder,
  substitute, rename in one step, and clean up on error and on SIGINT/SIGTERM (research R6), so that
  T016 passes.
- [X] T018 [P] Create `packages/design-system/tokens/`:
  - `package.json`: `@codebase/ds-tokens@0.1.0`, `exports` `./tokens.css` and `.`;
  - `tokens.css`: semantic custom properties plus the Tailwind `@theme` mapping;
  - `src/index.ts`: token names.

  See `specs/003-app-shell-workspace/contracts/design-system-packages.md`.
- [X] T019 [P] Create `packages/design-system/components/` (`@codebase/ds-components@0.1.0`, React
  peer dependency). Write tests first in `packages/design-system/components/tests/`, then implement
  `Heading`, `Text`, `StatusBadge` (loading, ok and error) and `LanguageSwitch`. Use logical
  properties and tokens only.
  Done note: the tests and the code for T019–T021 were written in the same step, so these tests were not seen failing first.
- [X] T020 [P] Create `packages/design-system/patterns/` (`@codebase/ds-patterns@0.1.0`). Write the
  test first in `packages/design-system/patterns/tests/`, then implement `SimplePage` (title,
  actions, children).
- [X] T021 [P] Create `packages/design-system/eslint-config/` (`@codebase/eslint-config-ds@0.1.0`):
  a flat config with three `no-restricted-syntax` selectors whose messages start with
  `ds/no-hex-color`, `ds/no-arbitrary-value` and `ds/no-physical-direction` (research R10). Write
  `packages/design-system/eslint-config/tests/rules.test.ts` with one passing and one failing sample
  per rule. →005: spec 005 owns rule 8 and may replace this with a plugin.
- [X] T022 Implement `scripts/ds-release.ts`. It checks that the four package versions are equal,
  runs `pnpm pack` for each into `templates/web-business/vendor/design-system/`, and packs twice to
  confirm identical bytes. If the bytes differ, it normalizes the tar entries (research R4). Run it
  once for `0.1.0`.
  Done note: the two packs were byte-identical, so no normalization was needed or written; the script stops with an error if they ever differ.
- [X] T023 Write `packages/cli/tests/template-versions.test.ts`. It checks that `template.json`
  `designSystem` equals all four package versions, and that the four `.tgz` files exist and match
  that version.
- [X] T024 Implement `scripts/template-lock.ts`. It generates a shell into a scratch folder
  outside the repository, runs `pnpm install`, copies `pnpm-lock.yaml` back into
  `templates/web-business/`, and deletes the scratch folder (research R5).

**Checkpoint**: the CLI generates the fixture template correctly, and the design-system packages
are released into the template's vendor folder.

---

## Phase 3: User Story 1 - Create a working app shell with one command (Priority: P1) 🎯 MVP

**Goal**: `codebase new acme-portal --profile web-business` produces a shell that installs,
type-checks, tests and builds. Its start page reports the API status.

**Independent Test**: quickstart V1, V2 and V2b. Scenario 3 (healthy page with a database) is
proven by the local run in V2b (T034), and again through the container in US2.

- [X] T025 [P] [US1] Create the template root files in `templates/web-business/`:
  - `package.json`: name `__APP_NAME__`; `engines.node >=24` and `packageManager:
    pnpm@12.8.1` (analysis G1); every script in
    `specs/003-app-shell-workspace/contracts/shell-layout.md`, including `lint`, `db:up`, `dev`
    and `ci:local`; all root dev dependencies, including `@codebase/eslint-config-ds` from the
    vendored `.tgz`. Later tasks do not edit this file (analysis I5);
  - `eslint.config.js` with the typescript-eslint base config only, so `pnpm lint` works from US1
    on (analysis I1);
  - `pnpm-workspace.yaml`;
  - `tsconfig.base.json`;
  - `.gitignore` and `.gitattributes`;
  - `README.md`: prerequisites with versions, one-line steps, the environment table, and the
    offline note.
- [X] T026 [P] [US1] Create `templates/web-business/packages/contracts/`: `@app/contracts`, with
  the `HealthResponse` Zod schema in `src/health.ts`.
- [X] T027 [US1] Write `templates/web-business/apps/api/test/health.test.ts`. Expect 200 ok when
  the database answers and migrations are done, and 503 unavailable when the database is down or
  the migrator has not finished.
- [X] T028 [US1] Implement `templates/web-business/apps/api/src/`:
  - `main.ts`: run the migrator before `listen()`; on failure, exit with a message naming
    `DATABASE_URL`; on `EADDRINUSE`, exit with a message naming `APP_PORT` and the port
    (analysis G3);
  - `app.module.ts`;
  - `health.controller.ts`;
  - `db.ts`;
  - `migrate.ts`;
  - serving of the built web files with an SPA fallback, on port `APP_PORT`.

  →004: the hand-written health controller and call must be generated once spec 004 exists (plan
  Complexity Tracking).
- [X] T029 [US1] Create:
  - `templates/web-business/apps/api/drizzle/` with an empty migrations journal. `db:migrate`
    run twice must be a no-op (FR-013). →004: spec 004 adds migrations from entities;
  - `templates/web-business/compose.yaml` with the `db` service only: `postgres:17-alpine@sha256:…`,
    a named volume, a health check, no published port. US2 adds the app service;
  - `templates/web-business/compose.dev.yaml`: an override that publishes `db` on
    `127.0.0.1:${DEV_DB_PORT:-55432}` only, used by `pnpm db:up` and never by CI or the
    container run (spec FR-011, analysis U1 = B).
- [X] T030 [US1] Write `templates/web-business/apps/web/test/start-page.test.tsx` (Vitest, jsdom,
  Testing Library) for the loading, ok and error states in English.
- [X] T031 [US1] Implement `templates/web-business/apps/web/`:
  - `index.html` (title `__APP_TITLE__`);
  - `vite.config.ts` (React and Tailwind plugins; dev server on `WEB_DEV_PORT`, default 5173, with
    `strictPort` and a pre-start check that exits naming `WEB_DEV_PORT` if the port is taken, and
    `/api` proxied to `http://localhost:${APP_PORT:-3000}`);
  - `src/main.tsx` (TanStack Query provider, router);
  - `src/app-title.ts`;
  - `src/start-page.tsx`, built from `SimplePage`, `Heading` and `StatusBadge`, polling
    `/api/health` with `HealthResponse`, and importing `@codebase/ds-tokens/tokens.css`.

  Depend on the vendored `.tgz` files with `file:` specifiers.
- [X] T032 [US1] Create `templates/web-business/playwright.config.ts` (base URL from `APP_PORT`) and
  `templates/web-business/e2e/start-page.spec.ts`, which checks for "API healthy".
- [X] T033 [US1] Run `scripts/template-lock.ts` to produce `templates/web-business/pnpm-lock.yaml`.
  Confirm the lockfile does not contain the root package name. If it does, set the template root
  name to `app` and move the app name to the README and the start page only (research R5).
- [X] T034 [US1] Write `packages/cli/tests/shell-local.e2e.test.ts` (WSL). It covers:
  - V1–V2: generate `acme-portal` into a scratch folder outside the repository, run `pnpm install
    --frozen-lockfile`, `typecheck`, `lint`, `test` and `build`, and assert each exits 0 with no
    file changed;
  - V2b: `pnpm db:up` publishes the database on 127.0.0.1 only, with no other interface
    (analysis U1); `pnpm dev` serves the start page on the web dev server
    (`http://localhost:$WEB_DEV_PORT`, `/api` proxied to `APP_PORT`) and it reports "API healthy";
    with `APP_PORT` occupied, the API exits naming `APP_PORT`; with `WEB_DEV_PORT` occupied,
    `pnpm dev` exits naming `WEB_DEV_PORT` (analysis G3, L1);
  - a second generation inside the repository root (where the toolkit's `pnpm-workspace.yaml`
    lives) installs and builds as its own workspace (analysis G2).

  It removes its containers, volumes and scratch folders at the end.

**Checkpoint**: US1 is independently testable and is the MVP.

---

## Phase 4: User Story 2 - Ship the shell as one container (Priority: P1)

**Goal**: one image, compose with PostgreSQL, migrations on start, a health check, and one
published port.

**Independent Test**: quickstart V3 and V4.

- [X] T035 [P] [US2] Create `templates/web-business/Dockerfile` and `.dockerignore`. The
  Dockerfile uses `node:24-alpine@sha256:…`, corepack, a frozen install with a cache mount, a
  build, `USER node`, `HEALTHCHECK` on `/api/health`, and one exposed port (research R8).
- [X] T036 [P] [US2] Extend `templates/web-business/compose.yaml` (from T029) with the app service:
  - project name `__APP_NAME__`;
  - the app depends on the database being healthy;
  - only `${APP_PORT:-3000}` is published.
- [X] T037 [US2] Write `packages/cli/tests/shell-container.e2e.test.ts` (WSL Docker). It covers:
  - V3: healthy within 60 s (SC-005), with the time recorded;
  - exactly one published port;
  - a restart with a rebuilt image keeps the data and applies no new migration;
  - V4: with the database stopped, the app exits with a message naming `DATABASE_URL` and the
    container is unhealthy;
  - the image runs as a non-root user (`docker inspect` user), and the `Dockerfile` and
    `compose.yaml` pin every image by digest (FR-019, analysis G4).

  It removes its containers, images and volumes at the end.

**Checkpoint**: US1 and US2 both work. This also proves US1 scenario 3 (healthy page with a
migrated database).

---

## Phase 5: User Story 3 - Continuous integration from the first commit (Priority: P2)

**Goal**: one CI sequence, run the same way locally and by the hosted workflow.

**Independent Test**: quickstart V5 and V6 (local). V12 (hosted) is the owner's step.

- [X] T038 [US3] Create `templates/web-business/scripts/ci.sh`: steps 0–9 in
  `specs/003-app-shell-workspace/contracts/shell-layout.md`. Step 0 is a preflight that checks
  Node 24, pnpm 12.8.1 and Docker with compose v2, each failure naming the prerequisite and the
  required version (analysis G1). Use `set -euo pipefail`, a trap that runs `docker compose down
  -v`, a 120 s health wait, and no `sudo`. The `ci:local` script already exists from T025.
- [X] T039 [P] [US3] Create `templates/web-business/.github/workflows/ci.yml`. Pin actions by
  commit SHA, use Node 24 with corepack, run `pnpm exec playwright install --with-deps chromium`,
  then `bash scripts/ci.sh`. →005: spec 005 adds `codebase verify`, duplication and security
  scanning to the shell's CI.
- [X] T040 [US3] Write `packages/cli/tests/shell-ci.e2e.test.ts` (WSL). V5: `bash scripts/ci.sh`
  passes steps 0–9 and leaves no containers or volume. Preflight: with `docker` removed from
  `PATH`, the script stops at step 0 naming Docker and its required version. V6: with one failing unit test the script
  stops at the test step, no image is built, and cleanup still runs.
  Done note: the preflight case uses a fake `docker` first on `PATH` whose `compose` subcommand fails, not removal of `docker` from `PATH`.
- [ ] T041 [US3] OWNER: create a GitHub repository, push a freshly generated shell, and confirm the
  workflow passes on its first run (quickstart V12, SC-003). This run is also the Linux evidence for
  SC-002 (analysis I7). Record the run link and result in
  `specs/003-app-shell-workspace/evidence.md`. Until this is done, T040 is the CI evidence (roadmap
  003 exit evidence, reworded by P3).

**Checkpoint**: local CI is green. Hosted CI waits for the owner.

---

## Phase 6: User Story 4 - Design system wired in from the start (Priority: P2)

**Goal**: the start page is in Arabic (RTL) and English and uses design-system parts only. The
design-system lint config fails on the three violation kinds.

**Independent Test**: quickstart V7 and V8.

- [X] T042 [US4] Extend `templates/web-business/eslint.config.js` (from T025) to apply
  `@codebase/eslint-config-ds` to `apps/web/**`. The dependency and the `lint` script already exist
  from T025; this task edits only `eslint.config.js`. →005: dependency-cruiser and the
  architecture rules arrive with spec 005 (decision D1).
- [X] T043 [US4] Extend `templates/web-business/apps/web/test/start-page.test.tsx` to cover Arabic
  (`dir="rtl"`, `lang="ar"`, Arabic text), the loading, ok and error states in both languages, and
  persistence of the choice. These tests fail until T044.
- [X] T044 [US4] Implement `templates/web-business/apps/web/src/i18n.ts` (the `en` and `ar`
  dictionaries) and the `LanguageSwitch` on the start page. Set `lang` and `dir` on `<html>`, keep
  the choice in `localStorage`, and use logical utilities only (FR-014).
- [X] T045 [US4] Re-run T034 on the finished US4 template. Run `scripts/template-lock.ts` first only
  if a dependency changed.
- [X] T046 [US4] Write `packages/cli/tests/shell-lint.e2e.test.ts` (WSL). It adds `ml-2`,
  `w-[13px]` and `#ff0000` to a generated shell's start page one at a time, and asserts that
  `pnpm lint` fails and names `ds/no-physical-direction`, `ds/no-arbitrary-value` and
  `ds/no-hex-color` respectively (quickstart V8, SC-006).

**Checkpoint**: US1–US4 all work together.

---

## Phase 7: User Story 5 - Predictable for agents (Priority: P3)

**Goal**: deterministic output, clean JSON, and safe refusal of invalid requests, proven on the
real template.

**Independent Test**: quickstart V9 and V10.

- [X] T047 [P] [US5] Write `packages/cli/tests/determinism.test.ts`. It generates `acme-portal` from
  the real template twice into scratch folders, and compares the SHA-256 of every file and both
  `--json` outputs. It also asserts:
  - no file contains the scratch path, the user name or the host name;
  - no `.env` file of any kind is generated (FR-016);
  - the CLI source imports only the `node:` modules `fs`, `path`, `util`, `url` and
    `process`, so it has no network, child-process or install path (FR-006, analysis G4).
- [X] T048 [US5] Run the hash listing on Windows (Node 24) and in WSL with the same inputs. Record
  both lists and whether they match in `specs/003-app-shell-workspace/evidence.md` (quickstart V9,
  SC-004).
- [X] T049 [P] [US5] Write `packages/cli/tests/invalid-input.test.ts` covering every V10 case: exit
  code, `error.code`, zero files written, and no prompt with stdin closed (SC-007).

**Checkpoint**: all five user stories are independently verified.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T050 [P] Write `packages/cli/tests/shell-independent.e2e.test.ts` (WSL). It copies a
  generated shell to a folder outside the repository and builds and runs it with no toolkit path
  reachable. It then searches the image's `/app` for the toolkit path or CLI name, allowing the
  `@codebase/ds-*` package names (quickstart V11, SC-008).
  Done note: the toolkit was not moved away. The proof is build-context isolation (the image is built from the shell folder alone, outside the repository) plus a search of the built image and the shell files.
- [X] T051 [P] Write `packages/cli/tests/vendor-tamper.e2e.test.ts` (WSL). Changing one byte of a
  vendored `.tgz` must make `pnpm install --frozen-lockfile` fail. If it does not, add a hash check
  to `templates/web-business/scripts/ci.sh` and test that instead (research R4).
- [X] T052 [P] Write the root `README.md` for the toolkit: how to run `node
  packages/cli/src/main.ts new …`, the maintainer scripts `ds:release` and `template:lock`, and the
  release order in `specs/003-app-shell-workspace/data-model.md`.
- [X] T053 Produce the bootstrap evidence (constitution Principle V; FR-025, FR-026, SC-009):
  typecheck, Vitest, Semgrep (no high-severity finding) and jscpd over `packages/`, `templates/` and
  `scripts/`, and over one generated shell. Record the commands, exit statuses and dates in
  `specs/003-app-shell-workspace/evidence.md`.
- [X] T054 Record the follow-ups for later specs in `specs/003-app-shell-workspace/work-log.md`:
  - 004 generates the health call and client;
  - 005 adds dependency-cruiser, rule 8 as a verified check covering CSS files and `style={{…}}`,
    and the rule 5 decision on the health call;
  - 006 adds Testcontainers integration tests and the empty and no-permission screen states;
  - 010 decides whether drift checks cover the vendored design-system files.
- [ ] T055 OWNER: starting from an empty folder, follow only the toolkit README and the shell README
  until the start page shows "API healthy", and time it. Record the minutes in
  `specs/003-app-shell-workspace/evidence.md` (SC-001: 10 minutes or less with a warm cache).
- [ ] T056 OWNER: log the hours spent on 003 in the effort log of
  `specs/003-app-shell-workspace/work-log.md` and compare them with size S, 5 engineer-days or less
  (SC-010). If over, record the split decision.
- [X] T057 Run quickstart V1–V11 end to end in WSL and record each result in
  `specs/003-app-shell-workspace/evidence.md`. Remove every container, image, volume and scratch
  folder the tests created.
  Done note: V7's "API stops" error state is proven by the shell's unit tests (English and Arabic), not in a browser. The browser checks cover "API healthy" and the Arabic/RTL switch.

---

## Dependencies & Execution Order

### Phase dependencies

- **Phase 1**:
  - T001 (OWNER, G0 block, done 2026-12-08) blocked T005 onward. T004 was never blocked.
  - T002 (done 2026-12-08) confirmed that no other design system exists.
  - T003 (done 2026-12-08) decided P1–P6.
- **Phase 2**: needs Phase 1. It blocks all user stories.
- **US1 (Phase 3)**: needs Phase 2. It is the MVP.
- **US2 (Phase 4)**: needs US1, because it builds the image from the US1 shell.
- **US3 (Phase 5)**: needs US1 and US2, because CI runs the container smoke test. T041 (OWNER)
  needs T040 and a repository.
- **US4 (Phase 6)**: needs US1. It can run in parallel with US2 and US3: US3 edits only
  `scripts/ci.sh` and `.github/workflows/ci.yml`, US4 only `eslint.config.js` and `apps/web/`, and
  every `package.json` script and dependency comes from T025 (analysis I5). T045 re-runs T034
  afterwards.
- **US5 (Phase 7)**: needs Phase 2, and must run on the final template after US1–US4.
- **Polish (Phase 8)**: needs all stories. T055 and T056 (OWNER) come last.

### Dependencies on later specs (→0NN)

Nothing in 003 waits for a later spec. These 003 results are changed later:

| Spec | Changes |
| --- | --- |
| 004 | Generates the health call and client (T028), and adds migrations from entities (T029) |
| 005 | Adds dependency-cruiser and the architecture checks (T042), replaces or verifies the lint rules (T021), and adds verify and scanning to CI (T039) |
| 006 | Adds Testcontainers and the remaining screen states (T054) |
| 010 | Decides drift coverage of the vendored files (T054) |

### Within each story

Tests are written first and fail before the code they cover. Contracts come before API, API
before web, and web before e2e.

## Parallel Opportunities

- **Phase 1**: T007 and T008.
- **Phase 2**: T011 and T012. Then T018, T019, T020 and T021 (four separate packages), alongside
  T013–T017.
- **US1**: T025 and T026.
- **US2**: T035 and T036.
- **US3**: T039 alongside T038.
- **US5**: T047 and T049.
- **Polish**: T050, T051 and T052.

Example for Phase 2:

```text
Task: "T018 tokens package in packages/design-system/tokens/"
Task: "T019 components package in packages/design-system/components/"
Task: "T020 patterns package in packages/design-system/patterns/"
Task: "T021 eslint-config package in packages/design-system/eslint-config/"
```

## Implementation Strategy

### MVP first

1. T001, T002 and T003 (OWNER) are done.
2. Phases 1 and 2.
3. US1.
4. Stop and validate with quickstart V1–V2. The shell is already usable for spec 004.

### Incremental delivery

US1 → US2 (container) → US3 (CI) → US4 (design system wired) → US5 (agent guarantees) → Polish.
Each step keeps T034 green.

### Size check

The plan estimate is 4.75 engineer-days against size S (research R12). If Phase 2 alone takes over
2 days, record it in `specs/003-app-shell-workspace/work-log.md` and propose splitting the
design-system starter set (T018–T022, T042, T046) into its own spec before continuing (roadmap
SC-003).
