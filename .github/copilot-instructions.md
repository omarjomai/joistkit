# Copilot instructions

This repository's guidance for coding agents is in [AGENTS.md](../AGENTS.md). In short:

- Node.js 24 or newer and pnpm only. Check a change with `pnpm typecheck` and `pnpm test`.
- The architecture rules are checks, not text: see `docs/concepts.md` for what each one means and
  which check reports it.
- How to work on a change: [CONTRIBUTING.md](../CONTRIBUTING.md). New features follow the
  spec-driven flow in `docs/spec-driven-flow.md`.
