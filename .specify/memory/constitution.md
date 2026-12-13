<!--
Sync Impact Report
==================
Version change: 1.3.2 → 1.4.0 (2026-12-13)
Bump rationale: MINOR. The Purpose now calls Joistkit an open-source toolkit (was "private"), at
the owner's decision to publish it under the MIT license; no principle, rule or gate changes.

Modified principles: none
Modified sections: Purpose (the first paragraph under the title)
Added sections: none
Removed sections: none

Templates requiring updates:
  - .specify/templates/*.md ✅ no edit needed
  - specs/001-v1-roadmap/spec.md ✅ Revision Log row for 1.4.0 added in the same change
Follow-up TODOs (proposals for the owner, not applied):
  - "Out of v1" lists "hosted registry, public packages, licensing". Read as product features
    (publishing packages to a registry, license management), it does not conflict with a public
    repository; if it is meant to cover the repository, it needs its own amendment.
  - Principle I says AGENTS.md MUST stay under one page and MUST NOT restate rules; the AGENTS.md
    written for the release has a short "Rules" list. Either trim it to pointers, or amend.
  - The 1.3.2 follow-up on the word "private" is resolved by this amendment.

Earlier entries:
Version change: 1.3.1 → 1.3.2 (2026-12-12)
Bump rationale: PATCH. Wording only, approved by the owner on 2026-12-12: the project was renamed
Joistkit, so "Codebase" becomes "Joistkit", `codebase <command>` becomes `joist <command>` and
`.codebase/` becomes `.joist/`. No rule, gate or principle changes meaning.

Modified principles: none (names only)
Modified sections: none
Added sections: none
Removed sections: none

Templates requiring updates:
  - .specify/templates/*.md ✅ no edit needed
  - specs/ ✅ left as history; specs/001-v1-roadmap/spec.md has a rename note at the top
Follow-up TODOs:
  - The Purpose still calls the toolkit "private"; whether to change that word is a meaning change
    for the owner to decide, not part of this rename.

Earlier entries:
Version change: 1.3.0 → 1.3.1 (2026-12-09)
Bump rationale: PATCH. Wording only, approved by the owner on 2026-12-09 after the second analysis
of spec 005 (its low finding on this file). No rule, gate or principle changes meaning.

Modified principles:
  - V. Verified Before Done: the Rationale says "specs 002–005b" (was "specs 002–005"), to match
    the bootstrap clause, which since 1.3.0 ends when spec 005b is Done.
Modified sections: none
Added sections: none
Removed sections: none

Templates requiring updates:
  - .specify/templates/*.md ✅ no edit needed
  - specs/001-v1-roadmap/spec.md ✅ Revision Log row for 1.3.1 added in the same change
  - specs/005-architecture-checks-verify/ and specs/005b-rule-checks-toolkit-verify/spec.md ✅
    their Sources and Constitution Check name 1.3.1 as the reference (updated on 2026-12-09 after
    the third analysis of 005); where they cite v1.3.0 it is as the amendment that made the
    changes they rely on, which is still true.
  - Codebase v1 Spec.md ⚠ still says verify "runs all twelve"; the owner decided on 2026-12-09 to
    leave that source document as it is; this constitution wins where they differ.

Deferred items / follow-up TODOs: unchanged from 1.3.0 (below).

Previous report (1.2.0 → 1.3.0, 2026-12-09)
-------------------------------------------
Version change: 1.2.0 → 1.3.0 (2026-12-09)
Bump rationale: MINOR. Materially changed guidance approved by the owner on 2026-12-09 after the
analysis of spec 005 and its split into 005 and 005b (roadmap Revision Log, 2026-12-09). Five
points (analysis findings C1–C5; spec 005 proposals P1, P2, P3, P5):
  - C1/P1: `codebase verify` runs every architecture rule that has a check and lists the others
    as not built yet with their owning spec (was: "all twelve architecture rules").
  - C2/P5: the bootstrap evidence clause ends when spec 005b is Done (was: spec 005), because
    toolkit changes get `codebase verify` evidence only with 005b.
  - C3/P2: the code graph is generated on every `verify` from spec 011 on.
  - C4/P3: `codebase verify --affected` is required from spec 012 on; until then a full
    `codebase verify` run satisfies the requirement.
  - C5: a command's run details (date, durations) are kept in a separate run section, which is
    excluded from the determinism rule.
No principle removed.

Modified principles:
  - V. Verified Before Done: verify bullet (C1), agent bullet (C4), bootstrap clause (C2)
  - VI. Toolkit, Not Runtime: determinism bullet (C5), code graph bullet (C3)
Modified sections:
  - Development Workflow and Quality Gates: agent workflow steps 2 and 5 (C3, C4)
  - Governance: Compliance review (C2)
Added sections: none
Removed sections: none

Templates requiring updates:
  - .specify/templates/plan-template.md ✅ no edit needed (Constitution Check reads this file)
  - .specify/templates/spec-template.md ✅ no edit needed
  - .specify/templates/tasks-template.md ✅ no edit needed
  - specs/001-v1-roadmap/spec.md ✅ Revision Log row for 1.3.0 added in the same change
  - specs/005-architecture-checks-verify/ ✅ spec, plan and tasks cite v1.3.0; proposals marked
    applied; task T055 done
  - specs/005b-rule-checks-toolkit-verify/spec.md ✅ cites v1.3.0
  - Codebase v1 Spec.md ⚠ still says verify "runs all twelve"; it is a source document and was
    not edited; this constitution wins where they differ.

Deferred items / follow-up TODOs:
  - Remove the bootstrap clause in a PATCH amendment once spec 005b is Done.
  - Rule 11's enforcer text ("Migration checklist") is proposed for change in spec 005b (its P1)
    and lands together with that check.
  - AGENTS.md does not exist yet (unchanged).

Previous report (1.1.0 → 1.2.0, 2026-12-08)
-------------------------------------------
Version change: 1.1.0 → 1.2.0 (2026-12-08)
Bump rationale: MINOR. Materially changed guidance approved by the owner in spec 003 (proposals
P4–P6): the design-system scope now allows a minimal starter set inside the Codebase repository
until the design-system project ships (P4); the stack table records decisions D1 and D2 as
resolved (P5); and the screen-state rule now requires the states that can occur on a screen, with
states that cannot occur recorded as not applicable in the screen's spec (P6). No principle
removed.

Modified principles:
  - V. Verified Before Done: screen-state bullet (P6)
Modified sections:
  - Stack Profile and Scope Constraints: Workspace and Web rows (P5); UI constraints (P4)
Added sections: none
Removed sections: none

Templates requiring updates:
  - .specify/templates/plan-template.md ✅ no edit needed (Constitution Check reads this file)
  - .specify/templates/spec-template.md ✅ no edit needed
  - .specify/templates/tasks-template.md ✅ no edit needed
  - specs/001-v1-roadmap/spec.md ✅ Decision Register D1, D2, D5 resolved in the same change
  - specs/003-app-shell-workspace/ ✅ spec, plan and tasks cite v1.2.0

Deferred items / follow-up TODOs:
  - Open questions still open in the v1 Spec: auth library, app #2 domain, Crystal integration
    point, time budget (workspace tooling, web framework and design-system location are resolved).
  - Bootstrap clause in Principle V still expires when spec 005 is Done (unchanged).
  - AGENTS.md does not exist yet (unchanged).

---- Previous report (1.1.0, 2026-10-16) ----
Version change: 1.0.0 → 1.1.0 (2026-10-16)
Bump rationale: MINOR. Materially expanded guidance: a temporary "Bootstrap evidence" rule in
Principle V, referenced from Governance > Compliance review. It resolves analysis finding C1 on
spec 002: the rule "every change MUST carry a green `codebase verify` evidence report" could not be
met before spec 005 ships `codebase verify`. No principle removed or redefined.

Modified principles:
  - V. Verified Before Done: added "Bootstrap evidence (temporary)" bullet and rationale sentence
Modified sections:
  - Governance > Compliance review: accepts the bootstrap evidence report until spec 005 is Done
Added sections: none
Removed sections: none

Templates requiring updates:
  - .specify/templates/plan-template.md ✅ no edit needed (Constitution Check reads this file)
  - .specify/templates/spec-template.md ✅ no edit needed
  - .specify/templates/tasks-template.md ✅ no edit needed
  - specs/002-benchmark-baseline/plan.md ⚠ Constitution Check row V should cite the bootstrap
    evidence report (follow-up, outside this command)

Deferred items / follow-up TODOs:
  - Remove the bootstrap clause in a PATCH amendment once spec 005 is Done (it expires on its own,
    but the text should not linger).
  - Open questions in the v1 Spec remain non-constitutional until resolved (unchanged).
  - AGENTS.md does not exist yet (unchanged).

---- Previous report (1.0.0, 2026-10-02) ----
Version change: (unversioned template) → 1.0.0
Bump rationale: Initial ratification. All placeholders replaced with project-specific governance
derived from "Codebase v1 Spec.md" and "Codebase Purpose and Measured Impact.md" (both 2026-10-02).

Principles (template slot → ratified title):
  - [PRINCIPLE_1_NAME] → I. Executable Rules Over Documentation (NON-NEGOTIABLE)
  - [PRINCIPLE_2_NAME] → II. Compose Modules, Write Only App-Specific Logic
  - [PRINCIPLE_3_NAME] → III. Module Contracts and Boundaries
  - [PRINCIPLE_4_NAME] → IV. Secure and Tenant-Isolated by Default (NON-NEGOTIABLE)
  - [PRINCIPLE_5_NAME] → V. Verified Before Done
  - Added: VI. Toolkit, Not Runtime
  - Added: VII. Measured, Not Felt
  - Added: VIII. Prove Reuse Before Expanding Scope

Added sections:
  - Stack Profile and Scope Constraints (template [SECTION_2_NAME])
  - Development Workflow and Quality Gates (template [SECTION_3_NAME])
  - Governance (filled)

Removed sections: none

Templates requiring updates:
  - .specify/templates/plan-template.md ✅ no edit needed (reads constitution at runtime via
    its "Constitution Check" gate)
  - .specify/templates/spec-template.md ✅ no edit needed
  - .specify/templates/tasks-template.md ✅ no edit needed
  - Command files under .claude/skills/ ✅ no edit needed (out of scope for this command)

Deferred items / follow-up TODOs:
  - Open questions in the v1 Spec (workspace tooling, auth library, app #2 domain, design-system
    repo location, Crystal integration point, weekly time budget) are NOT constitutional until
    resolved. Resolving any of them that changes a constraint below requires an amendment.
  - AGENTS.md (runtime guidance file referenced in Governance) does not exist yet.
-->

# Joistkit Constitution

Joistkit is an open-source toolkit that lets AI coding agents assemble business applications from
tested, full-stack modules, so they write only the app-specific business logic. Its value is not
scaffolding speed; it is that composed code stays correct and maintainable after generation.

## Core Principles

### I. Executable Rules Over Documentation (NON-NEGOTIABLE)

- Every rule Joistkit cares about MUST exist as a module, a type, or a failing check. A rule that
  exists only in prose (AGENTS.md, READMEs, review comments) is a suggestion, not a rule.
- When the same review comment appears more than once, it MUST be converted into a lint rule,
  type constraint, or CI check before the next app is started.
- `AGENTS.md` MUST stay under one page: the agent workflow, the profile, and where module READMEs
  live. Rules MUST NOT be restated there; they live in the checks.
- Module READMEs MUST be short, task-focused, and loaded on demand only.

**Rationale**: Evidence shows prose context files do not reliably raise agent correctness; types
and failing checks remove whole categories of issues before review.

### II. Compose Modules, Write Only App-Specific Logic

- Agents MUST first check whether an existing module covers a need (`joist graph context`,
  `joist catalog`, `joist inspect`) and, if so, install it via `joist plan` +
  `joist apply` instead of writing it.
- App-specific code MUST be expressed with the 12 composition primitives only: `defineApp`,
  `defineModule`, `defineEntity`, `defineOperation`, `can`, `defineEvent`, `on`, `slot`,
  `defineListPage`, `defineFormPage`, `defineDetailPage`, `defineJob`. Each primitive MUST live
  in its designated location (e.g. `defineOperation` in `server/operations/*.ts`).
- Controllers, fetch calls, and API types MUST NOT be written by hand; REST endpoints, OpenAPI,
  and the TypeScript client are generated.
- Business rules MUST live in operations, never in controllers, pages, or hooks.
- Installed modules MUST be customized only through `config` and declared `extensionPoints`
  (`on(...)`, `slot(...)`). Editing module internals in an app is a contract failure to be fixed
  in the module, not patched in the app.
- Duplicated blocks above the jscpd threshold MUST fail CI; reuse is by import, not copy-paste.

**Rationale**: Agents fail on pattern selection and exact wiring, not missing knowledge. A small
typed vocabulary turns wrong compositions into compile errors, and reuse removes 40–70% of the
code an agent would otherwise write.

### III. Module Contracts and Boundaries

- Every module MUST be a full-stack feature folder (`server/`, `web/`, `tests/`, `README.md`)
  with a typed `module.manifest.ts`. The manifest is the single source the resolver, generator,
  graph, and agents read to understand a module.
- Manifests MUST declare `id`, `version`, `description`, `profiles`, `requires`, `conflicts`,
  `config` (Zod schema), `owns`, `provides`, `extensionPoints`, `tests`, `upgradeNotes`,
  `license`, and `source`.
- A module MUST NOT install unless every `requires` resolves, no `conflicts` is present, its
  `profiles` include the app's profile, and nothing it `owns` collides with an installed module.
- Modules MUST import each other only through their `public.ts`.
- A module MUST write only tables it `owns`.
- Dependencies MUST point inward: server domain code MUST NOT import HTTP or UI code.
- Module contracts MUST be extracted from a real, working app (reference app #1), not designed
  in the abstract.

**Rationale**: Gains disappear if app #2 must edit module internals. Explicit ownership and
boundaries keep modules reusable and make collisions detectable before install.

### IV. Secure and Tenant-Isolated by Default (NON-NEGOTIABLE)

- Every operation MUST declare a `policy`; no operation runs unauthenticated by default. This is
  enforced by the type of `defineOperation` and a graph check.
- Tenant-scoped tables MUST filter by `organizationId`, proven by the per-module integration
  test template ("member cannot read or write another organization's data", every endpoint).
- Every operation MUST run inside a transaction and MUST record an audit entry when its module
  requests one; every state-changing operation in reference apps MUST write an audit entry.
- Invariants that matter MUST also be database constraints, not only application checks.
- Input MUST be validated with Zod schemas shared by operations and forms.
- Auth, permissions, tenant isolation, and input handling MUST live in tested modules, not in
  freshly generated agent code.
- No high-severity Semgrep (SAST) finding may merge.

**Rationale**: Unguided AI code fails security checks ~45% of the time. Moving the riskiest
surface into hardened, tested modules places it under SAST and module tests.

### V. Verified Before Done

- `joist verify` MUST run typecheck, tests, every architecture rule that has a check, the
  design-system lint config, jscpd, and Semgrep, and MUST write an evidence report. The report
  MUST list all twelve rules; a rule whose check a later spec adds MUST be listed as not built yet
  with its owning spec, and MUST NOT count as passed.
- An agent MUST NOT report a task done until `joist verify --affected` is green, and MUST
  attach the evidence report to its result. Until spec 012 adds `--affected`, a full
  `joist verify` run satisfies this. Humans review decisions, not formatting.
- Each module MUST ship its own unit (Vitest), integration (Testcontainers PostgreSQL), and e2e
  (Playwright) suites as declared in its manifest `tests` field.
- Screens MUST render each of the loading, empty, error, and no-permission states that can occur
  on that screen, in Arabic (RTL) and English, and MUST have tests proving it. A state that cannot
  occur (for example no-permission on a screen without sign-in) MUST be recorded as not applicable
  in the screen's spec.
- `joist verify --drift` MUST fail when installed module files differ from their recorded
  hashes anywhere other than declared extension points.
- Changes SHOULD stay small; PR size is capped to prevent the review bottleneck returning.
- **Bootstrap evidence (temporary)**: until `joist verify` can check both generated apps and
  the toolkit itself (catalog spec 005b Done in roadmap 001), every change MUST instead carry a manual evidence report listing, for the code it
  touches: the exact commands run, their exit status, and the date, covering typecheck, the
  automated tests, Semgrep (no high-severity finding), and jscpd (duplicates above threshold
  reported). A change with any failing item MUST NOT be reported done. Checks that need `verify`
  itself (architecture rules, drift) are exempt during bootstrap. This clause expires when spec
  005b is Done; from then on only `joist verify` evidence counts.

**Rationale**: AI raised review time 91% in field data; quality assurance is the bottleneck. An
automated verifier and evidence report shrink the human review load per change. The bootstrap
clause keeps the same gate in force while the verifier itself is being built (specs 002–005b).

### VI. Toolkit, Not Runtime

- Joistkit MUST write ordinary source code into the app; the app MUST build, run, and deploy
  without Joistkit present.
- Modules are installed by copy-in with recorded provenance (module ID, version, file hashes).
  v1 reports drift; merges are manual.
- The CLI is the single interface for humans and agents. Every command MUST be non-interactive,
  accept `--json`, and be deterministic for the same pinned inputs. Details of one run (date,
  durations, tool output tails) MUST be kept in a separate run section of a command's output,
  which is excluded from the determinism rule.
- The code graph (`.joist/graph.db`) MUST be generated from manifests and code on every
  `verify`, from spec 011 on (which builds the graph), and MUST NOT be edited by hand. Agents SHOULD consume a focused subgraph
  (`joist graph context`) instead of reading the whole repository.
- Any later interface (e.g. an MCP server) MUST wrap the CLI, not bypass it.

**Rationale**: A toolkit avoids runtime lock-in; determinism and `--json` make agent behavior
reproducible; a generated graph cannot drift and keeps agent context small.

### VII. Measured, Not Felt

- The 10-task benchmark baseline (plain Claude Code or Codex, no Joistkit) MUST be recorded
  before phase 1 starts.
- Claims about speed or quality MUST be backed by benchmark data measured by clock and tooling,
  never by self-report.
- v1 success targets, measured on app #2 against the baseline:
  - Wall-clock speed-up ≥ 1.7x;
  - Freshly agent-written code < 30% of changed lines per feature (generator provenance);
  - First-pass success (types + tests + architecture checks) > 70% of tasks;
  - Human corrections after "done": 0–1 per task;
  - Duplicated blocks and SAST findings per 1,000 lines below baseline;
  - Module edits needed by app #2: configuration and extension points only.
- The speed and quality models MUST be re-estimated after app #2 / Gate 4 using benchmark data.

**Rationale**: Developers in METR's study felt 20% faster while measuring 19% slower. Only
measured results justify continued investment.

### VIII. Prove Reuse Before Expanding Scope

- v1 supports exactly one stack profile (`web-business`) and the core modules `auth`,
  `organizations`, `members-roles`, `invitations`, `audit-log`, `notifications-email`.
- Anything that multiplies combinations or maintenance (new profiles, upgrade engine, MCP server,
  hosted registry, billing/payments, complex workflows) MUST wait until app #2 has proven reuse.
- A milestone phase MUST start only after the previous phase's gate passes. If Gate 4 fails, module
  contracts MUST be fixed before anything new is built.
- Speculative features, extension points without a consumer, and configuration for fixed values
  MUST NOT be added.

**Rationale**: The main risks are wrong module contracts and building two platforms at once;
tight scope keeps the investment within its 11–16 engineer-week payback window.

## Stack Profile and Scope Constraints

**Profile `web-business`** (the only supported profile in v1; every module is tested against it):

| Layer | Requirement |
| --- | --- |
| Language | TypeScript with `strict: true` across the stack |
| Workspace | pnpm workspaces + dependency-cruiser (D1 resolved in spec 003; switching to Nx requires an amendment) |
| Backend | NestJS modular monolith owning business rules, authorization, data access |
| Database | PostgreSQL, same engine in dev, test, and prod |
| Data access | Drizzle ORM + drizzle-kit migrations; schemas live inside each module |
| Validation | Zod, shared by operations and forms |
| API | REST + OpenAPI with a generated TypeScript client; never hand-written |
| Web | React + Vite SPA, TanStack Query, React Router (Next.js deferred to a later portal profile; D2 resolved in spec 003) |
| UI | Design-system packages (tokens, components, page patterns, lint config) |
| Tests | Vitest, Testcontainers PostgreSQL, Playwright |
| Quality | ESLint + dependency-cruiser, jscpd, Semgrep, all run by `joist verify` |
| Delivery | One Docker image per app, GitHub Actions CI, health check and migration step |

**UI constraints**: UI MUST use design-system tokens and page patterns: no hex colors, no
arbitrary Tailwind values, logical `start`/`end` instead of `left`/`right`. RTL and i18n are
required from day one. The design system is a separate project consumed as packages; building it
is out of Joistkit's scope. Until that project ships its packages, Joistkit keeps a minimal
starter set (tokens, a few base components, page patterns, and the lint config) as separate
packages inside its own repository, with enforced boundaries. Apps consume it only through its
package entry points. The starter set is replaced, not grown, when the design-system project
ships.

**Out of v1**: automatic upgrades and three-way merges; Expo and SQLite profiles; MCP server;
multi-version catalog graph; hosted registry, public packages, licensing; billing, payments, and
complex workflow modules; building the design system.

## Development Workflow and Quality Gates

**Agent workflow for every task**:

1. Read the task contract (goal, acceptance criteria).
2. Run `joist graph context` on the area the task touches (from spec 011 on).
3. If a module covers the need: `joist plan`, then `joist apply`.
4. Write only app-specific code with the 12 primitives.
5. Run `joist verify --affected` (a full `joist verify` until spec 012); fix until green.
6. Report done with the evidence report attached.

**Architecture rules** (each MUST be a failing check in CI):

| # | Rule | Enforced by |
| --- | --- | --- |
| 1 | Modules import each other only through `public.ts` | dependency-cruiser |
| 2 | A module writes only tables it `owns` | Custom ESLint rule + graph check |
| 3 | Every operation declares a `policy` | `defineOperation` type + graph check |
| 4 | Tenant-scoped tables filter by `organizationId` | Per-module integration test template |
| 5 | No hand-written controllers, fetch calls, or API types | ESLint ban + generated client diff |
| 6 | Business rules live in operations only | dependency-cruiser layer rules |
| 7 | Server domain code imports no HTTP or UI code | dependency-cruiser |
| 8 | UI uses design-system tokens/patterns, logical directions | Design-system ESLint config |
| 9 | No duplicated block above the threshold | jscpd |
| 10 | No high-severity SAST finding | Semgrep |
| 11 | Invariants that matter are database constraints | Migration checklist + module tests |
| 12 | Module files match recorded hashes except at extension points | `joist verify --drift` |

**Phase gates**: v1 runs in four phases (8–11 engineer-weeks total). Reference app #1 (team task
manager) is built by hand first and modules are extracted from it. App #2 MUST reuse `auth`,
`organizations`, `members-roles`, `invitations`, and `audit-log` unchanged except for config and
extension points. Gate 4 is the go/no-go decision for further investment. After v1, in order:
upgrade engine, MCP server wrapping the CLI, Expo profile.

## Governance

- This constitution supersedes all other practices, guides, and conventions for Joistkit. Where
  a spec, plan, task list, or AGENTS.md conflicts with it, the constitution wins until amended.
- **Amendments** MUST be made by editing `.specify/memory/constitution.md` with a Sync Impact
  Report, a version bump, and the updated Last Amended date. Amendments that change a check MUST
  land together with the corresponding check change. Resolving an open question from the v1 Spec
  that alters a constraint here requires an amendment.
- **Versioning** follows semantic versioning:
  - MAJOR: removal or backward-incompatible redefinition of a principle or rule;
  - MINOR: new principle or section, or materially expanded guidance;
  - PATCH: clarifications, wording, and non-semantic fixes.
- **Compliance review**: every `/speckit-plan` MUST pass a Constitution Check before research and
  again after design. Every change MUST carry a green `joist verify` evidence report, or, until
  spec 005b is Done, the bootstrap evidence report defined in Principle V. Any
  deviation MUST be justified in the plan's Complexity Tracking with the simpler alternative that
  was rejected and why. Compliance is reviewed at each phase gate.
- **Runtime guidance**: agents use `AGENTS.md` (one page) and module READMEs for operational
  guidance; neither may introduce rules that are not enforced by checks.

**Version**: 1.4.0 | **Ratified**: 2026-10-02 | **Last Amended**: 2026-12-13
