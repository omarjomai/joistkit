# Implementation Plan: Web Primitives

**Branch**: `004b-web-primitives` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004b-web-primitives/spec.md`

**Status**: In progress. Started while 004 awaits its owner task (T062); the owner recorded an
exception to roadmap FR-007 on 2026-12-08, so implementation has started.

Owner answers of 2026-12-08: **[Q1]** FR-017 = A (example pages in the toolkit fixture only),
**[Q2]** FR-018 = A (explicit form fields). Parts that depend on the open spec 003 decisions are
marked **[TS]** and **[AGE]**.

## Summary

Add `packages/web-primitives` (`@codebase/web-primitives`): the four web primitives `slot`,
`defineListPage`, `defineFormPage` and `defineDetailPage`, typed against the generated client of
004 through a `Register` augmentation that `codebase-gen` writes into `api.ts`. Add three page
patterns (`ListPage`, `FormPage`, `DetailPage`), a shared `PageState` and a `Button` to the
design-system starter packages. Pages render the four screen states from 004's operation outcomes,
in Arabic and English. Proof: a 10-case page misuse catalog on 004's harness, list, form and detail
example pages with a slot fill on 004's "notes" fixture with state tests in both languages
[Q1], and template version 3, which wires `createWebApp` into new apps with no pages.

## Technical Context

**Language/Version**: TypeScript, `strict: true`, as in 004. [TS]: the shell is on TypeScript
6.0.3; the misuse harness parses `tsc` CLI output and works under 6 or 7.

**Primary Dependencies**:
- Peers, pinned by the template: React 19.3.1, TanStack Query 5.104.5, React Router 8.5.0,
  `openapi-fetch` 0.17.0, `@codebase/ds-components` and `@codebase/ds-patterns` 0.2.0.
- No new third-party dependency. [AGE]: none needed.

**Storage**: none.

**Testing**: Vitest with jsdom and Testing Library (already toolkit dev dependencies) for patterns,
pages and states; 004's misuse harness; 003/004's end-to-end suite in WSL.

**Target Platform**: as 003 and 004; unit tests and the harness on Windows and Linux.

**Project Type**: a library package plus design-system additions in the existing toolkit
workspace, a generator change, and a template update.

**Performance Goals**: a page adds no request beyond its operation's; list pages request one page
of rows at a time.

**Constraints**: pages reach the API only through the generated client (rule 5); tokens, logical
directions and the design-system lint (rule 8); every text in both languages; the API never
depends on the web package (rule 7); CI step list unchanged; no secrets; benchmark kit untouched.

**Scale/Scope**: 4 primitives, 1 web package, 3 patterns + 1 state panel + 1 component, 10 misuse
cases, 3 example pages with 1 slot fill, template version 3. Estimate: 6.75 engineer-days (research
R1, size M).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies how | Status |
| --- | --- | --- |
| I. Executable Rules | Page misuse is a type error or a start-up failure, with a test per case. | Pass |
| II. Compose Modules | Completes the 12 primitives. Pages are compositions of patterns and operations; no hand-written request code. Home locations documented; checks are 005's. | Pass |
| III. Module Contracts | Extension points are the declared customisation surface (`slot`), as the source spec intends. Manifests are 008. | Pass (scoped) |
| IV. Secure by Default | Pages show no-permission from the server's `forbidden`; the client never decides access. No secrets in the web bundle. | Pass |
| V. Verified Before Done | Every screen state in both languages is tested or recorded not applicable. Bootstrap evidence for toolkit and fresh app. | Pass |
| VI. Toolkit, Not Runtime | The web package is vendored and lockfile-pinned, like 004's. | Pass |
| VII. Measured | No benchmark change. | Pass |
| VIII. Prove Reuse First | Only the three patterns the primitives need; example pages stay in the toolkit [Q1]; prepared cut ready (R1). Started before 004 is Done by owner request (Complexity Tracking). | Justified |
| UI constraints | Page patterns are named in the starter set; three are added, minimal; replaced when the design-system project ships. 004's P3 settled without an amendment. | Pass |
| Stack table | React + Vite, TanStack Query, React Router, design-system packages: all as written. | Pass |

**Post-design re-check**: pass. No new third-party dependency, no service. The one non-primitive
helper (`createWebApp`) mirrors 004's `createServer`.

## Project Structure

### Documentation (this feature)

```text
specs/004b-web-primitives/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md  tasks.md
├── contracts/ (web-primitives-api.md, page-patterns.md, page-misuse-catalog.md)
└── checklists/requirements.md
```

### Source Code (repository root)

Built during implementation (started 2026-12-08 under the owner's FR-007 exception).

```text
packages/web-primitives/                 # @codebase/web-primitives (vendored into apps)
├── package.json  tsconfig.build.json
├── src/
│   ├── index.ts                         # the 4 primitives, SlotProps, createWebApp, PagesProvider, Register, Text
│   ├── register.ts  text.ts  i18n.ts    # paths registry, { en, ar }, built-in state texts
│   ├── list-page.tsx  form-page.tsx  detail-page.tsx
│   ├── slot.tsx                         # points, fills, error boundary
│   ├── states.ts                        # 004 outcome -> screen state
│   └── web-app.tsx                      # createWebApp: checks, routes, PagesProvider
└── tests/
    ├── unit/                            # states, typing helpers, createWebApp checks
    ├── misuse/                          # *.fail.ts, *.ok.ts, *.startup.test.ts (004's harness)
    └── fixture/notes/web/               # pages/{notes-list,new-note,note-detail}.tsx, slots.ts, pages.ts [Q1]
packages/design-system/patterns/src/     # + list-page.tsx, form-page.tsx, detail-page.tsx, page-state.tsx
packages/design-system/components/src/   # + button.tsx
packages/primitives/src/gen/client.ts    # + Register augmentation (0.2.0)
scripts/primitives-release.ts            # + web-primitives
templates/web-business/                  # template version 3
├── vendor/codebase/                     # + codebase-web-primitives-0.1.0.tgz, primitives 0.2.0
├── vendor/design-system/                # 0.2.0
└── apps/web/src/{main.tsx, pages.ts, generated/api.ts}
```

**Structure Decision**: a second vendored package next to `packages/primitives`, so each side
keeps its dependencies (research R2). Patterns stay in the design-system packages, so the
design-system project can replace them without touching the primitives.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Specified and planned while its dependency 004 is not Done (FR-007) | Owner request on 2026-12-08 | Implementation stays blocked; the plan is checked again before it starts. |
| Module augmentation (`Register`) written by the generator | Pages must be typed by the app's own operations while the primitives stay the package's exports | A generated typed wrapper would make the primitives app files, not package exports (research R3). |
| `slot(point, …)` instead of the source spec's `slot('name', …)` | Props can be checked without a global registry; the point still carries its name | A string name needs every page registered globally to type the props (research R6). |

## Blockers and Risks

1. **004 not Done (FR-007).** Owner task T062 (hours) is open. Nothing in 004b is built until it is
   done or the owner records an exception.
2. **Type complexity.** Deriving list, command and record shapes from openapi-fetch's path types
   is the riskiest part (R3). Mitigation: the misuse catalog and the `ok` twins pin the behaviour,
   and the declarations check from 004 (`declarations.test.ts`) is copied for this package, so the
   built `.d.ts` is checked against app-style code.
3. **Release coupling.** Template version 3 bumps three vendored releases at once (primitives 0.2.0,
   web-primitives 0.1.0, design system 0.2.0); one lockfile refresh and one full end-to-end run
   cover them.
4. **003 and 004 owner tasks** (003: T041, T055; 004: T062) will run against template version 3
   if they are done after this lands.
