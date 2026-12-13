# FAQ

**Is Joistkit a framework or a runtime?**
No. It is a toolkit. `joist new` writes ordinary source code into your app, and the app builds and
runs without Joistkit. The packages it uses are vendored into the app as files.

**Is it ready for production?**
Not yet. v1 is in progress. The app shell, the primitives, the web pages, the design system, the
architecture checks and `joist verify` work. Installable modules, the code graph and drift checks
are planned. See the [roadmap](../specs/001-v1-roadmap/spec.md).

**Why are the packages vendored instead of installed from npm?**
So an app works with a frozen lockfile and no registry account, and so an app always has exactly
the versions it was tested with. The packages are not published to npm yet.

**Which stack does an app use?**
TypeScript, NestJS, PostgreSQL with Drizzle, React with Vite and Tailwind, Vitest and Playwright,
and pnpm. One profile, `web-business`, exists in v1.

**Do I need Docker?**
Not to create an app or run its unit tests. You need it for the local database, the container
run, the end-to-end tests and `joist verify`.

**Why does a new app download its security rules?**
The security check uses Semgrep's registry rules. Their license (the Semgrep Rules License) allows
your own internal use but not redistributing them, so Joistkit does not ship them. Each app
downloads them once with `pnpm security:rules` and keeps the file; its CI downloads them only if
the file is missing. If your app's repository is public, list the file in `.gitignore`.

**Can I switch a check off?**
Not with a comment: a comment that disables a check fails the `silencing` check. Put an exception
in the check's configuration, with a comment that says why. Reviewers see it there.

**Does it work on Windows?**
Creating apps, unit tests and lint run on Windows. The Docker-based steps are tested in WSL.

**Which coding agents does it support?**
Any agent that can run shell commands. [AGENTS.md](../AGENTS.md) is the guide for agents. The Spec
Kit commands are installed for Claude Code and for agents that read `.agents/`.

**Where do I report a bug or a security issue?**
Bugs: a GitHub issue with the bug template. Security issues: see [SECURITY.md](../SECURITY.md).
Do not open a public issue for a vulnerability.
