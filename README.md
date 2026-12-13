# Joistkit

**Build business apps with coding agents, on tested building blocks and checked rules.**

Joistkit is a toolkit for full-stack TypeScript business apps. It gives an app a fixed shape:
modules, operations, generated API clients, a design system, and a list of architecture checks
that run in CI. Coding agents (and people) then write only what is specific to the app. One
command, `joist verify`, runs every check and writes an evidence report.

Status: **v1 in progress**. See the [roadmap](specs/001-v1-roadmap/spec.md).

## Why

Coding agents write code fast. In larger apps they also copy code instead of reusing it, put
business rules in the wrong place, and skip checks. Joistkit turns the rules into things that run:
a primitive with a required policy, a lint rule, a boundary check, a test. A rule that exists only
in a document is a rule an agent will break.

## Quickstart (30 seconds)

You need Node.js 24 or newer and pnpm (`corepack enable` turns it on; on Node.js 25 or newer,
run `npm install -g corepack` first).

```bash
git clone https://github.com/omarjomai/joistkit.git
node joistkit/packages/cli/src/main.ts new my-app --profile web-business
cd my-app
pnpm install
pnpm test
```

`joist new` writes a complete app shell: an API, a web app in English and Arabic, a database with
migrations, Docker files and CI. The app does not depend on this repository. Next steps are in
[Getting started](docs/getting-started.md).

## Features

- **Composition primitives.** `defineModule`, `defineEntity`, `defineOperation`, `defineEvent`,
  `defineJob` and more. Every operation must declare who may call it.
- **Generated client.** The API description and the web client are generated from the operations.
  No hand-written routes, fetch calls or API types.
- **Web page primitives.** List, form and detail pages with loading, empty, error and
  no-permission states, in two languages.
- **Design system.** Tokens, components and page patterns, with lint rules that keep pages on them.
- **Architecture checks.** Module boundaries, layers, duplication, a security scan and more, as one
  list that both CI and `joist verify` run.
- **Tenant isolation tests.** A reusable suite that calls every operation as another
  organization's people and fails if any data leaks.
- **Spec-driven work.** Every feature goes through a written spec, plan and task list
  ([GitHub Spec Kit](https://github.com/github/spec-kit)).

## Architecture

```text
joistkit/
├── packages/cli               the `joist` CLI: `joist new`, `joist verify` (Node standard library only)
├── packages/primitives        @joistkit/primitives: server primitives, runtime, job worker, generator
├── packages/web-primitives    @joistkit/web-primitives: list, form and detail pages, slots
├── packages/design-system/*   @joistkit/ds-tokens, ds-components, ds-patterns, eslint-config-ds
├── packages/checks            @joistkit/checks: the architecture checks an app runs itself
├── templates/web-business     the app shell that `joist new` copies
├── reference/team-tasks       reference app #1: sign-up, organizations, roles, invitations
└── specs/                     specifications, plans and task lists (the roadmap is 001)
```

An app made by `joist new` has two parts. The API (NestJS and PostgreSQL through Drizzle) is built
from modules; each module holds its entities, operations, events and jobs. The web app (React and
Vite) declares pages with the web primitives and calls the API only through the generated client.
More in [Concepts](docs/concepts.md).

## Documentation

- [Getting started](docs/getting-started.md)
- [Concepts](docs/concepts.md): modules, operations, primitives, design system, rules and verify
- [CLI reference](docs/cli.md)
- [The spec-driven flow](docs/spec-driven-flow.md)
- [FAQ](docs/faq.md)

## Contributing

Contributions are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Coding agents: read
[AGENTS.md](AGENTS.md). Please follow the [Code of Conduct](CODE_OF_CONDUCT.md) and report security
issues as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Omar Jemai
