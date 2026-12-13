# Implementation Plan: App Shell and Workspace (`codebase new`)

**Branch**: `003-app-shell-workspace` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-app-shell-workspace/spec.md`

**Status**: Ready. Started before G0 by owner decision on 2026-12-08. The owner lifted the
implementation block on 2026-12-08; G0 itself has not passed. Plan revised the same day for the
first analysis run (15 findings) and constitution v1.2.0. The owner decided D1, D2 and D5 on 2026-12-08,
all as option A (spec Clarifications). Parts shaped by each decision are tagged **[D1]**, **[D2]**
or **[D5]**, so a later change of decision shows what it touches. Parts tagged **[DS]** exist only
because no design system was found.

## Summary

This spec adds the first `codebase` command, `codebase new <app> --profile web-business`, to a new
toolkit workspace at the repository root, next to the untouched `benchmark/` kit. The command uses
only the Node standard library. It copies a versioned template tree, substitutes the app name into
a fixed list of files, and writes the result atomically, so the output is byte-identical on Windows
and Linux.

The generated shell is a standalone pnpm workspace with:

- an API (NestJS, a Drizzle migrator, a health endpoint, and serving of the built web files);
- a React + Vite start page in English and Arabic (RTL);
- one container image with compose and PostgreSQL;
- a CI script that the GitHub Actions workflow also calls.

The shell gets the design-system starter packages as vendored `.tgz` files pinned by the lockfile.
Those packages (tokens, four components, one page pattern, and a lint config with three rules)
live in the toolkit repository until the design-system project ships its own.

## Technical Context

**Language/Version**: TypeScript with `strict: true`. The toolkit uses erasable syntax only and
runs directly on Node.js 24 type stripping (same as `benchmark/`). The shell is compiled with
TypeScript 6.0.3. The reference apps use 7.0.2, but typescript-eslint 8.75 supports only
TypeScript below 6.1 (TypeScript 7 has no JavaScript API), and ESLint is required (work-log,
2026-12-08).

**Primary Dependencies**:

- **Toolkit CLI**: none at runtime.
- **Toolkit dev dependencies** (root `package.json`, analysis I3): TypeScript 6.0.3, Vitest 5.0.3,
  `@types/node` 24.19.1; for the design-system package tests: React 19.3.1 and React DOM, jsdom
  and Testing Library; for the lint-config tests: ESLint and typescript-eslint. Versions not taken
  from the reference apps are pinned at implementation.
- **Shell**: pins taken from `benchmark/reference/S1-backoffice` (research R2 and R8):
  - [D2] React 19.3.1, Vite 8.3.4, React Router 8.5.0, TanStack Query 5.104.5;
  - Tailwind 4.3.3;
  - NestJS 12.2.0;
  - Drizzle ORM 0.45.4, drizzle-kit 0.31.11, pg 8.23.1;
  - Zod 4.6.5;
  - Vitest 5.0.3, Playwright 1.63.0;
  - ESLint with typescript-eslint, version pinned at implementation;
  - jsdom and Testing Library, pinned at implementation.

**Storage**:

- Toolkit: plain files only (templates, vendored `.tgz`).
- Shell: PostgreSQL 17 (container, digest-pinned), with only migration bookkeeping in template
  version 1. For local development, `compose.dev.yaml` starts only the database and publishes it
  on 127.0.0.1 (spec FR-011, analysis U1 = B).

**Testing**:

- **Toolkit**: Vitest for the name rules, argument handling, atomic write and determinism (hash
  comparison).
- **Shell end-to-end test**: generate a shell and run its `scripts/ci.sh` in WSL with Docker.
- **Inside the shell**: Vitest (API health, start page states in both languages) and Playwright
  (start page through the container).

**Target Platform**:

- The CLI runs on Windows 11 and in WSL Ubuntu 24.04.
- Shell CI and containers run on Linux: WSL locally, and GitHub-hosted Ubuntu runners.

**Project Type**: A CLI tool plus a project template plus a small package set, all in one pnpm
workspace [D1].

**Performance Goals**:

- `codebase new` finishes in under 5 seconds (file copy only).
- The container is healthy within 60 seconds of start (SC-005).
- A local run of the shell CI takes 10 minutes or less with a warm cache (SC-001 budget).

**Constraints**:

- Offline generation.
- Determinism (FR-004).
- No secrets and no `.env` files.
- No change to `benchmark/`.
- No global installs: the CLI is run with `node <path>`.
- No `sudo` in any script.
- No database port on all interfaces: only the dev override publishes it, and only on 127.0.0.1.
- Dev ports are variables with documented defaults: `APP_PORT` (3000), `WEB_DEV_PORT` (5173) and
  `DEV_DB_PORT` (55432).

**Scale/Scope**:

- 1 command, 1 profile, 1 template (about 40 files), 4 design-system packages, 3 lint rules.
- Size estimate 4.75 engineer-days against size S (up to 5 days). See research R12.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies how | Status |
| --- | --- | --- |
| I. Executable Rules | The three design-system rules are lint failures, not prose. Shell CI fails on any step, with a prerequisite preflight first. Vendored `.tgz` files are integrity-pinned; that editing one fails the frozen install is proven by T051, with a hash check in `scripts/ci.sh` as fallback. | Pass |
| II. Compose Modules | No modules or primitives exist yet (specs 004 and 009), and the shell holds no business logic. But the health controller and the start page fetch of `/api/health` are hand-written, which Principle II and rule 5 forbid. | Justified deviation (see Complexity Tracking) |
| III. Module Contracts | Not applicable: no modules. The design-system packages expose only `exports` entry points. | N/A |
| IV. Secure by Default | No secrets, no `.env` files, a non-root container, digest-pinned base images, actions pinned by SHA, and only the app port published by the container run (the dev override binds the database to 127.0.0.1 only). Tests assert the user, digest and no `.env` (T037, T047). Semgrep on the toolkit and a fresh shell. The shell has no operations yet, so policy and tenancy rules start in 004 and 006. | Pass |
| V. Verified Before Done | A bootstrap evidence report (typecheck, tests, Semgrep, jscpd) for the toolkit and a fresh shell (FR-025, FR-026). Start page states that can occur (loading, ok, error) are tested in Arabic and English. Under constitution v1.2.0 (P6) a screen renders the states that can occur; empty and no-permission cannot occur on the start page and are recorded as not applicable in spec FR-014. This resolves analysis finding C1. | Pass |
| VI. Toolkit, Not Runtime | The shell builds, runs and ships without the toolkit (SC-008). The CLI is non-interactive, has `--json`, and is deterministic. | Pass |
| VII. Measured | Nothing in 003 changes the benchmark kit. The 002 baseline stays a no-Codebase measurement. | Pass |
| VIII. Prove Reuse First | **Exception**: Phase 1 is started before gate G0, by owner decision, and the owner lifted the implementation block on 2026-12-08 (see Complexity Tracking). Recorded in roadmap FR-008 and its Revision Log. The starter design-system set is limited to what the start page and three rules need, with no generation record and no parent-folder option (both cut as speculative). | Justified exception |
| Stack table | pnpm workspaces [D1], React + Vite SPA [D2] and design-system packages in the toolkit repository [D5], as decided by the owner. Deferred, each to the spec that first needs it: OpenAPI and the generated client (004), dependency-cruiser and duplication and security scanning in the shell (005), Testcontainers integration tests (006, with the first tables). | Pass, with deferrals |
| UI constraints | Constitution v1.2.0 (P4) allows a minimal starter set inside the Codebase repository until the design-system project ships [DS]. The starter set stays within that bound (research R3). | Pass |

**Post-design re-check (after Phase 1, revised 2026-12-08 against v1.2.0)**: pass. The design
added no dependency beyond the stack table, plus the toolkit's test tools and jsdom and Testing
Library for web unit tests. It added no service and no configuration for fixed values. The only
remaining entries in Complexity Tracking are the G0 exception, the hand-written health call and
the size risk.

## Parts Shaped by the Decisions

All three decisions are A (owner, 2026-12-08). The table records what option B would have changed,
so a reopened decision, or a design system found elsewhere (DS), shows its impact.

| Plan part | D1 = B (Nx) | D2 = B (Next.js) | D5 = B (own repo) | DS exists elsewhere |
| --- | --- | --- | --- | --- |
| CLI and its contract (`contracts/cli-new.md`) | unchanged | unchanged | unchanged | unchanged |
| Toolkit layout (R7) | Nx workspace at the root | unchanged | design-system packages move out; add a fetch at a pinned commit to the release script | design-system packages removed |
| Template mechanism (R5) | Nx generators instead of a file copy, plus a constitution amendment | unchanged | unchanged | unchanged |
| Shell workspace files (`package.json`, `pnpm-workspace.yaml`, lockfile) | replaced by `nx.json` and project files | unchanged | unchanged | unchanged |
| `apps/web`, start page, web tests (R9) | unchanged | rewritten for Next.js | unchanged | components imported from the real design system |
| Container and compose (R8) | unchanged | server runtime changes, health check unchanged | unchanged | unchanged |
| Design-system delivery (R4, vendored `.tgz`) | unchanged | unchanged | unchanged (source location only) | `.tgz` built from the real design system |
| Design-system starter packages (R3, R10) | unchanged | components must work in server components | location only | replaced; about 1 day less |
| CI (R11) | Nx affected commands | build step changes | unchanged | unchanged |
| Constitution amendment | yes (MINOR) | yes (MINOR) | P4 wording only | P4 starter-set clause unused |

## Project Structure

### Documentation (this feature)

```text
specs/003-app-shell-workspace/
├── spec.md
├── plan.md              # this file
├── research.md          # R1–R12
├── data-model.md
├── quickstart.md        # validation scenarios V1–V12
├── contracts/
│   ├── cli-new.md
│   ├── shell-layout.md
│   └── design-system-packages.md
├── checklists/requirements.md
└── tasks.md             # T001–T057
```

### Source Code (repository root)

Nothing below exists yet. The owner lifted the implementation block on 2026-12-08.

```text
package.json                         # [D1] toolkit root: scripts typecheck, test, ds:release, template:lock (no codebase script: run node packages/cli/src/main.ts from the target folder)
pnpm-workspace.yaml                  # [D1] packages/cli, packages/design-system/* (NOT benchmark/)
packages/
├── cli/
│   ├── package.json                 # @codebase/cli, no runtime dependencies
│   ├── src/main.ts                  # argument parsing, dispatch, JSON output, exit codes
│   ├── src/new.ts                   # validate → copy to temp → substitute → rename
│   ├── src/app-name.ts              # name rules (data-model.md)
│   └── tests/                       # unit + determinism + invalid-input + shell end-to-end
└── design-system/                   # [D5][DS]
    ├── tokens/  components/  patterns/  eslint-config/
templates/
└── web-business/                    # [D1][D2] shell tree per contracts/shell-layout.md
    ├── template.json
    ├── compose.dev.yaml             # local development database on 127.0.0.1 only (U1 = B)
    └── vendor/design-system/*.tgz   # [D5 source] produced by ds:release
scripts/
└── ds-release.ts, template-lock.ts  # maintainer scripts (research R4, R5)
benchmark/                           # unchanged; separate workspace (spec 002)
```

**Structure Decision**: The toolkit lives at the repository root. `benchmark/` stays a separate
pnpm workspace that is not listed in the root workspace (research R7). The CLI is a dependency-free
package run by Node type stripping. The template is data, not a workspace member. The
design-system starter set is four workspace packages.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Phase 1 spec started, and its implementation unblocked, before G0 (constitution VIII "a phase starts only after the previous gate passes") | Owner decisions on 2026-12-08: start 003 while 002 is paused, then lift the implementation block. | Waiting for G0 was the owner's to waive. Roadmap FR-008 now allows an owner exception recorded in the Revision Log, and the 2026-12-08 row records this one. G0 stays open; nothing in 003 changes the benchmark kit (T005, T010). |
| Hand-written health controller and `/api/health` fetch (Principle II, rule 5) | The shell must prove the API and database are up (FR-012, FR-014) before the generator exists. | Generating the client needs spec 004. When 004 lands it must generate this call. When 005 makes rule 5 a failing check, the health call must be generated or explicitly exempted there. |
| Size risk: 4.75 of 5 days | All roadmap 003 deliverables are kept. | Cutting CI or the container fails the roadmap's exit evidence. If the estimate is exceeded during tasks, split the design-system starter set into its own spec (roadmap SC-003). |

## Blockers and Risks

1. **G0 not passed.** The owner lifted the implementation block on 2026-12-08, so this no longer
   blocks 003. G0 stays open in the roadmap Gate Log, and spec 002 stays paused at stage 4.
2. **No design system exists.** The owner confirmed on 2026-12-08 (T002) that none exists anywhere
   else, so the starter set (research R3) stays as planned.
3. **Hosted CI needs a repository (T041, OWNER).** This project is not under version control, so
   SC-003 cannot be shown until the owner creates one. The local CI run is the interim evidence
   (roadmap 003 exit evidence, as reworded by P3).
4. **Playwright system libraries.** Locally they rely on the user-level library setup from spec 002
   (no `sudo`). On a new machine, an operator step is needed.
5. **Placeholder database credentials and Semgrep.** The local `app`/`app` credentials (research R8)
   could be reported by Semgrep. T053 must show no high-severity finding. If one appears, move the
   values to environment variables read by compose and the README, rather than suppressing the
   rule.
6. **`.specify/feature.json` points at 003.** Any `/speckit-*` command for 002 needs it set back
   to `specs/002-benchmark-baseline`.
