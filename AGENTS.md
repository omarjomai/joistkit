# AGENTS.md

Guidance for coding agents (and people) working in this repository: how to build and test, where
the rules live, the spec-driven flow, where to start and how to open a pull request.

## What this repository is

Joistkit, a toolkit for full-stack TypeScript business apps: the `joist` CLI (`packages/cli`), the
composition primitives (`packages/primitives`, `packages/web-primitives`), the design system
(`packages/design-system/*`), the architecture checks (`packages/checks`), the app template
(`templates/web-business`) and a reference app (`reference/team-tasks`). Specs are in `specs/`;
the roadmap is `specs/001-v1-roadmap/spec.md`.

## Build and test

Node.js 24 or newer; pnpm only (`corepack enable`; on Node.js 25 or newer, `npm install -g corepack`
first).

```bash
pnpm install
pnpm typecheck
pnpm test          # unit tests, any OS
pnpm test:e2e      # needs Linux with Docker, Semgrep 1.180.0 and Playwright Chromium
```

The reference app is its own pnpm workspace: run `pnpm install`, `pnpm typecheck`, `pnpm lint`
and `pnpm test` inside `reference/team-tasks`; `node scripts/checks.mjs` runs its whole CI.

After changing a package, release it into the template (`pnpm ds:release`,
`pnpm primitives:release`, then `pnpm template:lock`).

## The checks

The architecture rules are not repeated here: they are checks, and the checks report what breaks
them. In an app, `joist verify` (or `node scripts/checks.mjs`) runs the whole list and names the
rule of each finding; in this repository, `pnpm typecheck`, `pnpm test` and `pnpm test:e2e` do.
What each rule means and which check owns it: `docs/concepts.md`. How to work on a change
(tests, secrets, history files): [CONTRIBUTING.md](CONTRIBUTING.md) and
`.specify/memory/constitution.md`.

## The spec-driven flow

New features follow GitHub Spec Kit (`docs/spec-driven-flow.md`): `/speckit-specify`,
`/speckit-clarify` when needed, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`, then
`/speckit-implement`. The commands are in `.claude/skills/` and `.agents/skills/`; the principles
they check are in `.specify/memory/constitution.md`. A task is done only when its own check
passed; record the command and the result in the spec's `evidence.md`.

## Where to start

- Small fixes: the "Good first issues" in [CONTRIBUTING.md](CONTRIBUTING.md).
- Bigger work: the next "Planned" spec in the roadmap.
- Reading order: `README.md`, `docs/concepts.md`, then the package you will change and its tests.

## Opening a pull request

1. One topic per pull request.
2. Run `pnpm typecheck` and `pnpm test`; run `pnpm test:e2e` when the CLI, the template or anything
   an app runs changed.
3. Fill in `.github/pull_request_template.md`: what changed, why, how it was tested, and the issue
   or spec.
4. Say plainly if a check could not be run, and why.
