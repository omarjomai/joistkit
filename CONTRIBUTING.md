# Contributing to Joistkit

Thank you for helping. This guide covers setup, tests, how features are built, and how to open a
pull request. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Setup

You need Node.js 24 or newer and pnpm (`corepack enable` installs the version the repository pins; on Node.js 25 or newer, run
`npm install -g corepack` first).

```bash
pnpm install
pnpm typecheck
pnpm test
```

`pnpm test` runs the unit tests of the CLI, the primitives, the web primitives, the design-system
packages and the checks, on Windows, macOS or Linux.

### End-to-end tests

They need Docker with Compose v2, Semgrep 1.180.0 and Playwright Chromium, and run on Linux. The
apps they generate get the security rule set from `templates/web-business/config/semgrep-rules.yml`
when that file exists (it is not in the repository: run `pnpm security:rules` once in
`templates/web-business` to create it); otherwise each app's CI downloads it.

```bash
pnpm test:e2e
```

They generate apps from the template, run their CI and `joist verify`, and start disposable
PostgreSQL databases with Testcontainers. On Windows, run them in WSL from a synced copy:

```bash
bash scripts/sync-wsl.sh          # copies this tree to ~/joistkit and installs
cd ~/joistkit && pnpm test:e2e
```

### Packages and the template

The template vendors the packages as `.tgz` files. After changing a package, release it into the
template, then refresh the template's lockfile:

```bash
pnpm ds:release            # design-system packages
pnpm primitives:release    # @joistkit/primitives, web-primitives and checks
pnpm template:lock
```

When the template's files change, bump `version` in `templates/web-business/template.json` and
`templateVersion` in `templates/web-business/joist.checks.json` together (a test checks they match).

## How features are built

Every feature starts as a spec, with [GitHub Spec Kit](https://github.com/github/spec-kit). See
[docs/spec-driven-flow.md](docs/spec-driven-flow.md). In short:

1. Open an issue that describes the problem.
2. Write the spec: `/speckit-specify`, then `/speckit-clarify` if questions are open.
3. Plan it: `/speckit-plan`. Check it against `.specify/memory/constitution.md`.
4. List the tasks: `/speckit-tasks`, then review with `/speckit-analyze`.
5. Build it: `/speckit-implement`. Write each test before the code it covers.

Small fixes (a bug, a typo, a doc page) do not need a spec: an issue and a pull request are enough.

## Rules for code

- Never weaken, skip or delete a test to make it pass.
- Never switch a check off with a comment. If a check needs an exception, put it in the check's
  configuration with a comment that says why.
- Keep the architecture rules: see [docs/concepts.md](docs/concepts.md).
- Use pnpm only. Pin new dependencies to an exact version.
- No secrets, keys or real credentials anywhere, tests included. Tests generate their own values.
- `benchmark/` is a frozen measurement kit: change it only when a spec says so.
- Specs and work-logs are history: add to them; do not rewrite what they recorded.

## Commits and pull requests

- One topic per pull request. Keep it small enough to review.
- Write commit messages in the imperative, with a short first line ("Add the list page's empty
  state"). Explain why in the body when it is not obvious.
- Before you open the pull request, run `pnpm typecheck` and `pnpm test`, and `pnpm test:e2e` if
  you changed the CLI, the template or anything an app runs.
- Fill in the pull request template: what changed, why, how you tested it, and the spec or issue.
- CI must pass. A maintainer reviews every pull request.

## Good first issues

- **Form retry after a server error.** In `packages/web-primitives/src/form-page.tsx`, Retry after
  a server error resends the form with the password fields already cleared. Make Retry return to
  the form for forms with a password field, with a test.
- **Permission matrix: allowed roles.** In `packages/primitives/src/testing/matrix.ts`, an allowed
  role passes even when the call fails with `internal` or `validation`. Make those fail, with a test.
- **Accepting an invitation again after removal.** In the reference app
  (`reference/team-tasks/apps/api/src/invitations/server/operations/accept.ts`), accepting again
  after being removed answers success with no membership. Answer with a clear refusal instead.
- **A seeded case for the `isolation` check.** The toolkit's seeded-CI test has a case for each
  check step that owns a rule, except the new `isolation` step.
- **Documentation.** Anything unclear in `docs/` is a bug. Pull requests that make it clearer are
  welcome.

## Questions

Open a GitHub discussion or an issue. For security issues, follow [SECURITY.md](SECURITY.md)
instead.
