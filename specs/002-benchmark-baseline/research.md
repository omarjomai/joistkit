# Research: Benchmark and Baseline

All Technical Context unknowns are resolved below. Exact CLI flag names and transcript field
names MUST be confirmed against the pinned agent versions in the smoke run (tasks.md, setup
phase) before the task set is frozen; the decisions do not depend on exact spellings.

## R1 – Execution environment

- **Decision**: Run everything (harness, agents, apps, checks) inside WSL2 Ubuntu 24.04 with
  Docker Desktop WSL integration. The harness runs as the operator in a copy of `benchmark/` at
  `~/bench-kit`, synced from the Windows tree (the source of record for inputs) by
  `scripts/sync-kit.sh`, which also mirrors the outputs back (T079, readiness.md). The copy is
  closed to agents by the operator home's mode 700, and `/mnt/c` is restricted to the operator's
  uid (`umask=077`, R2). Workspaces live on the Linux filesystem under
  `/srv/bench-work/<agent>/runs/<run-id>/`.
- **Rationale**: Both agents and the app stack (containers, Testcontainers) are best supported on
  Linux; the Linux filesystem avoids OneDrive sync and slow Windows file I/O during builds; one
  environment for both agents keeps the comparison fair.
- **Alternatives considered**: Native Windows (Codex and Docker-heavy tooling less reliable,
  OneDrive interference); a cloud VM (adds cost and a variable not present in daily work).

## R2 – "Plain agent" isolation

- **Decision (configuration)**: Each agent runs with a dedicated, empty configuration home
  (`CLAUDE_CONFIG_DIR` / `CODEX_HOME` = `/srv/bench-work/<agent>/home`): no user memory or
  instruction files, no plugins, skills, hooks, or MCP servers. Only the model API key, the pinned
  model and auto-update switched off are set. The workspace contains only the start state (no git
  history) plus `TASK.md` and `STACK.md` (copy of `benchmark/stack-profile.md`).
- **Decision (file isolation)**: Each agent runs as its own Linux user (`bench-claude-code`,
  `bench-codex`), launched by the harness with `sudo -n -H -u <user> --preserve-env=<names>`
  and umask 002, so only the named variables cross the boundary. The harness also writes with
  umask 002: workspace files stay world-readable, because images built from them often run as a
  non-root user. Other users are kept out by the work root's mode 2770, not by file modes. One-time setup
  (`scripts/setup-isolation.sh`) creates the users; gives each a work root
  `/srv/bench-work/<agent>` (mode 2770, group = the agent's private group, operator added to that
  group); makes the operator home mode 700; restricts `/mnt/c` to the operator's uid via
  `/etc/wsl.conf` `[automount] options = "metadata,uid=…,gid=…,umask=077"`; and adds a sudoers
  rule (`NOPASSWD:SETENV`) for the two users only. Workspaces use `git init --shared=group` and
  are closed to the agent (mode 700) when a run ends, so an agent never sees its own earlier runs.
  Before every run, `bench run` probes as the agent user that the kit, `/mnt/c`, the operator home
  and the other agent's work root are neither readable nor traversable, and refuses to start
  otherwise; `scripts/check-env.sh` runs the same probes.
- **Decision (login)**: the operator chooses one of two ways per agent, and records it in the work
  log. (a) An API key exported in the operator's shell and passed as a named variable (spend is
  billed exactly as measured). (b) A one-time login made as the agent user, with the agent's config
  home set, and stored in that isolated home: `.credentials.json` for Claude Code, `auth.json` for
  Codex. With (b) there is no per-token bill, but subscription rate limits can pause a run; resume
  it with `bench resume`. `check-env.sh` checks that one of the two is present, and the smoke run
  proves it works. Credentials never enter evidence: only transcripts and Codex session rollouts
  are copied, and they are redacted.
- **Residual risk**: agent users are in the `docker` group (needed to build and run their app),
  which is root-equivalent. The isolation prevents accidental reads (the realistic failure:
  an agent searching the filesystem for examples), not a deliberate escape. The report states it.
- **Rationale**: The operator's daily setup has extra skills and hooks; those would contaminate
  the baseline and would differ from the Phase 4 setup (FR-010, FR-012). Separate users are the
  smallest mechanism that keeps the acceptance checks and other runs unreadable while agents keep
  the same tools, filesystem and Docker access as in daily work.
- **Alternatives considered**: Using the daily setup (not reproducible); same user with the kit
  moved elsewhere (any path the operator can read, the same-user agent can read too); containers
  per agent (stronger isolation but Docker-in-Docker for the app stack and a layer daily work does
  not have).

## R3 – Run mode: headless with resumable sessions

- **Decision**: Launch agents non-interactively with machine-readable event output (Claude Code
  print mode with stream JSON output and permission prompts bypassed inside the isolated
  workspace; Codex `exec` with JSON events, workspace-write sandbox with network access enabled).
  The prompt is fixed: "Implement the task in TASK.md using the stack in STACK.md. Report done
  when finished." Agent exit = "done reported". Corrections resume the same session with a
  standard correction message.
- **Rationale**: Exact timestamps and a complete transcript are captured automatically; no
  approval clicks pollute timing; corrections are countable events; identical for both agents
  and reusable in Phase 4.
- **Alternatives considered**: Interactive sessions timed by hand (not reproducible, SC-003
  fails); manual approval mode (operator latency dominates time).

## R4 – Corrections

- **Decision**: After a failed common check, the operator sends one correction via
  `bench correct`. Default is the standard template: "These checks fail: <check names and first
  50 lines of failure output>. Fix them and report done." Free-text corrections are allowed but
  flagged. Manual edits by the operator are recorded with `bench edit` and their diff captured.
  Each is one human correction. Operator response latency is logged as an event.
- **Rationale**: A standard template keeps the correction count comparable across agents and
  conditions; free text stays possible for genuinely stuck runs.
- **Alternatives considered**: Automatic feedback loop with no human (would not measure "human
  corrections"); unlimited free text (not comparable).

## R5 – Agent-written share (attribution)

- **Decision**: Changed lines = non-trivial added lines in `git diff <start>..<final>`, excluding
  lockfiles, `node_modules`, build output, binaries (fixed ignore list in config). Trivial lines
  (blank or punctuation-only) are excluded from numerator and denominator. The normalized tool
  calls are **replayed** over file contents (`harness/src/metrics/replay.ts`): a write sets a
  file's content; an edit is applied to the known content (the agent's earlier writes, or the
  start-state file read from `evidence/final.bundle`), and the lines it added are the whole lines
  that differ afterwards. This matters because Claude Code edits send line fragments, not whole
  lines. Patches and shell text (e.g. heredocs) contribute their lines directly. An added line in the
  final diff is **agent-written** if a replayed tool call added it; otherwise it is **generated**
  (produced by a command the agent ran, e.g. a project generator or migration tool).
  Share = agent-written / changed.
- **Finding (2026-10-18)**: the first version matched tool-input text against whole diff lines.
  Every Claude Code fragment edit was then counted as generated, and never as rework, while Codex
  patches (whole lines) were counted correctly, which biased the baseline between agents. The
  end-to-end test caught it, and the replay fixed it.
- **Rationale**: Works the same for both agents and for Codebase in Phase 4 (generator-produced
  module and client code is not in the agent's tool inputs), needs only stored evidence, and is
  deterministic.
- **Alternatives considered**: File-path allowlists of generated files (misses generators the
  agent chooses); file-watcher snapshots (more infrastructure, still cannot tell who wrote a line).

## R6 – Rework

- **Decision**: Rework = count of distinct non-trivial lines the agent wrote during the run that
  were later removed or replaced by another agent tool call or a manual edit, excluding lines
  present in the starting state. Computed from the same replay as R5: a line counts when a
  replayed tool call (or a later manual edit) removes a line that an earlier tool call added.
- **Rationale**: Implements the spec's within-run definition (Assumptions) from evidence alone.
- **Alternatives considered**: 3-week follow-on window (not applicable to isolated tasks, per spec).

## R7 – Seeds, reference solutions, and validation

- **Decision**: The operator builds three reference apps R1 (T01), R2 (T02), R3 (T03) by any
  means (agent help allowed, not measured). Two seeds are derived by removing the feature under
  test, stored as git bundles with one tag per variant:
  S1 (from R1) → variants for T04 (no invitations), T05 (no audit), T06 (entity removed),
  T08 (original rule), T10 (original field); S2 (from R2) → T07 (no job), T09 (original
  workflow). The reference solution of each add/change task is the reference app (or reference
  app plus a small patch for change tasks). `bench validate-task` requires: acceptance fails on
  the starting state, passes on the reference, and the seed passes its own seed suite.
  The harness materializes a variant (or a run's start commit) with `git archive` and `tar -xmf`,
  without history; `-m` gives every file the extraction time instead of the commit date, because
  seed commits share one fixed date and Docker's build-context transfer then reused a same-size
  file from another variant's build (`harness/tests/workspace.test.ts`).
- **Variants as built (2026-12-08)**: an add-task variant removes the whole feature and ships a
  freshly generated first migration and API client, as if the app never had the feature. T04
  removes invitations only: roles, the permission table and the mail service stay (dropping the
  mail library would change the lockfile). T05 removes the activity log; T06 removes activities.
  T07 removes the automatic close, the "Closed automatically" flag and the rule that refuses bids
  after "Ends at"; with that rule kept, T07 AC4 would already pass on the start state. The change
  tasks T08, T09 and T10 start from the reference itself: their variant file is a marker with no
  diff, and `scripts/build-seed.sh` tags the reference commit. Their `reference.patch` holds the
  change, with any data migration.
- **Rationale**: Each feature is built once; references and seeds stay consistent; SC-001 is
  provable by a command.
- **Alternatives considered**: Seeds from baseline run outputs (circular: checks must be validated
  before runs); separate seed per task (7 apps to maintain).

## R8 – Acceptance checks (black-box)

- **Decision**: Playwright Test against the running app only through the browser, driven by
  accessible roles and the visible English (and Arabic for T03) labels that the task contract
  fixes. Email assertions through the HTTP API of a Mailpit container started for that check run
  only, from the image pinned by digest in `config/images.json` (fingerprinted with `config/`). Each agent lane has its own host port range (app, SMTP, mail API), so concurrent runs
  never share ports or inboxes. Each check run starts from a fresh app stack
  (`docker compose -p <run-id> down -v` then `up -d --build`) and waits for the health URL. Cross-tenant checks capture a URL while user A browses and open it as user B,
  expecting a not-found or forbidden screen.
- **Owner decisions on hard criteria (2026-12-08)**:
  - T08 AC2 ("outside the screens"): the check captures the Owner's own delete request in the
    browser and replays it from the Coordinator's session through the browser context, with the
    Owner's replay as a positive control. It is the only check that sends a request the screens
    do not offer.
  - T09 AC3 and T10 AC3 (records saved before the change): a `before/` spec folder runs on the
    start state, and the candidate is then built on the same database (task T075).
  - T04 AC4: the "already used" half is checked; the 7-day expiry cannot be waited out in a check,
    so the reviewer checks it in the code.
  - T03: the account labels stay as listed in STACK.md in both languages (contract AC6). A
    "skipped" count (AC4) arises only when a selected candidate is hired in another session before
    the bulk action, because a hired candidate cannot be selected (AC5).
- **Two-phase check (T075, 2026-12-08)**: a seeded task may have a `before/` spec folder next to
  `acceptance/`. The one acceptance runner (`runAcceptance` in `harness/src/checks.ts`), used by
  `validate-task`, by the common check set of `bench run`, `check`, `correct` and `edit`, and by
  `bench recheck`, then runs with one Mailpit and one compose project: `down -v`; `up -d --build`
  of the start tree; health; the `before/` specs; `down` WITHOUT `-v` (with `--rmi local`, which
  drops only the start tree's built image); `up -d --build` of the candidate on the same project,
  so on the same database volume; health; the acceptance specs; teardown with `down -v --rmi local` from both
  trees, because `-v` only removes the volumes the current compose file declares. A before failure
  fails the acceptance step, is marked with a `bench:` line in its log, and the candidate is not
  built; the step keeps one result and one log.
  - Start tree: the seed tag for `validate-task`. For runs, the workspace's start commit, written
    with `git archive` into an operator-only temporary folder (mode 0700) outside the workspace and
    removed after the check, so agents never see it; `bench recheck` takes the same commit from the
    clone restored from `final.bundle`, which holds the whole history.
  - Hand-off: before specs save what the acceptance specs need (accounts, titles, addresses) in a
    JSON file named in `BEFORE_STATE_FILE`, fresh per acceptance run, outside workspaces and
    evidence, removed after it (`tasks/_support/before.ts`: `saveBeforeState`, `loadBeforeState`).
  - `validate-task` runs the before step in the start check (before and acceptance on the start
    tree; acceptance must fail) and in the reference check (before on the start tree, acceptance on
    the reference); `beforePasses` is true only if both before runs passed, and `freeze` requires
    it. The seed-suite run has no before phase.
  - The 600 s limit includes the before phase and both builds: that is what one acceptance check
    costs a run inside its time box (plan.md Performance Goals). Proof on 2026-12-08 with T09's
    trees (start `S2-workflow@T09`, candidate reference plus `reference.patch`) and throwaway specs:
    the owner closes an auction with a winning bid on the start state, then signs in on the
    candidate and sees "Awaiting payment"; whole check 65 s with a warm build cache. Control: the
    same check with the start tree as candidate fails only on "Awaiting payment"; a failing before
    spec fails the step without building the candidate.
  - `STACK.md` tells agents that existing data must survive `docker compose down` and
    `docker compose up -d --build` of a new version, which is the sequence this check runs.
- **Rationale**: Routes, APIs, and code structure differ between implementations and conditions;
  only user-visible behavior is common (FR-004).
- **Alternatives considered**: API-level tests (routes are implementation-specific); unit tests
  supplied to agents (leak the checks and dictate structure).

## R9 – Common check set

- **Decision**: In the workspace, in order: install with frozen lockfile; `pnpm typecheck`;
  `pnpm test`; acceptance check; Semgrep with the frozen rule snapshot, failing on any new
  high-severity finding. Script names, the committed lockfile and runtime behavior are fixed by
  the app runtime contract given to agents in `STACK.md`, so the install step never fails for a
  rule the agent was not told. For a task with a `before/` folder, the acceptance step is the
  two-phase check of R8, still one step with one log; `bench recheck` runs the same set on the
  final state rebuilt from `final.bundle`.
- **Rationale**: Condition-neutral (FR-014); Codebase-specific checks are excluded.

## R10 – Duplication and security measurement

- **Decision**: jscpd (pinned) with a fixed config (min 50 tokens, min 5 lines, ignore list from
  R5); duplicated-block metric = (clones at final − clones at start) per 1,000 changed lines.
  Semgrep CE (pinned) with registry packs for JavaScript, TypeScript, React, Node.js, OWASP Top 10
  and secrets, exported once to `config/semgrep-rules.yml` at freeze; ERROR = high, WARNING =
  medium; new findings = final minus start, matched by rule id, file, and normalized line text.
- **Rationale**: Same tools as the constitution's quality stack; frozen rules keep results stable
  over months until Phase 4.
- **Alternatives considered**: Live registry rules (drift between baseline and Phase 4).

## R11 – Cost

- **Decision**: Tokens (input, output, cache read/write) summed from transcript usage events;
  spend = tokens × `config/prices.json` (per model, pinned at freeze), reported as API-equivalent
  cost even if a subscription is used.
- **Decision (cap)**: each measured condition has a spend cap in `results/<condition>/budget.json`,
  set with `bench budget`. `bench run` refuses a new attempt (first or restart) when no cap is set or
  when the recomputed spend of all attempts has reached it. Running attempts are not stopped
  mid-run. Set the cap from the smoke-run costs (readiness.md, step C2).
- **Rationale**: Comparable across agents and over time regardless of billing plan; the cap makes
  the spending decision explicit before 20 long runs (analysis R4).

## R12 – Ordering and concurrency

- **Decision**: `bench plan` draws a random order per agent with a recorded PRNG seed. Two lanes
  run concurrently, one per agent, each following its own order. Each run records whether the
  other lane was active.
- **Rationale**: Satisfies FR-016/FR-017, fits 20 runs into the 7–10 day estimate, and keeps load
  symmetric between agents.
- **Alternatives considered**: Fully serial (≈60 hours of agent time alone; exceeds estimate);
  paired same-task runs (conflicts with independent random orders).

## R13 – Secrets in evidence

- **Decision**: Before evidence is written to `benchmark/results/`, the harness replaces the
  values of configured secret environment variables (model API keys, test SMTP credentials) with
  `[REDACTED]` and fails the save if a known key pattern remains.
- **Rationale**: Evidence is kept for all of v1 and may be shared during review.

## R14 – Runtime and dependencies of the kit

- **Decision**: Node.js 24 LTS running `.ts` files directly (type stripping); `tsc --noEmit` for
  type checking; `node:util` `parseArgs` for the CLI; Zod as the single schema source; Vitest for
  tests. No CLI framework, no database.
- **Rationale**: Smallest dependency surface consistent with the constitution's stack.
