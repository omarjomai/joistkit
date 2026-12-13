# Contract: `bench` CLI

Invocation: `node benchmark/harness/src/cli.ts <command> [options]` (alias `pnpm bench`), inside
WSL, as the operator. Implementation: `benchmark/harness/src/cli.ts`.

All commands are non-interactive, accept `--json` (machine-readable result on stdout, logs on
stderr), and are deterministic for the same files. Exit codes: `0` success, `1` check, validation
or run failed (including a run left in `failed-check`), `2` usage error, `3` protocol violation
(fingerprint mismatch, wrong run state, isolation or version check failed).

Conditions: `smoke` (only `--task SMOKE`, never planned or frozen), `baseline`, `codebase`.

| Command | Input | Effect / Output |
| --- | --- | --- |
| `bench validate-task <id> \| --all` | Task folder, seed, reference | Acceptance on the start state (must fail) and on the reference (must pass within 600 s, before phase and both builds included); seed suite on the start state (must pass, no before phase). With a `before/` folder, both acceptance checks first run it on the start state, and it must pass there (`beforePasses`). Writes `validation.json` |
| `bench freeze [--bump major\|minor\|patch]` | `tasks/` (minus SMOKE), `seeds/`, `config/`, `stack-profile.md`, `review-checklist.md`, `playwright.config.ts` | Refuses unless FR-001 (3/4/3), FR-005 (mix ± 10), every task validated on the current files, both models pinned and priced, Semgrep rules frozen. Writes `manifest.json` |
| `bench verify-set` | `manifest.json` | Exit 0 if every file matches; lists added, removed and changed files otherwise |
| `bench plan --condition <c> [--seed <n>]` | Manifest | Writes `results/<c>/plan.json` (random order per agent, PRNG seed, machine, task set fingerprint and version, empty `manifestHistory`). Never overwrites an existing plan |
| `bench plan --condition <c> --adopt-manifest --reason <text>` | Existing plan; task set validated and frozen again after a check fix (`benchmark/protocol.md` §6) | Refuses without a plan, when `verify-set` fails, or when the plan already uses the frozen set (exit 3); `--seed` with it is a usage error. Keeps seed, order, creation date and machine; sets the plan's fingerprint and version to the frozen ones and appends the replaced fingerprint, version, date and reason to `manifestHistory` |
| `bench budget --condition <c> [--usd <n> --note <text>]` | Results of the condition | Shows the spend cap and the recomputed API-equivalent spend of all attempts; with `--usd`, sets or changes the cap (history kept in `results/<c>/budget.json`) |
| `bench run --agent <a> --condition <c> [--task <id>]` | Plan (next unstarted task if `--task` omitted) | Refuses unless: set matches manifest and plan (after a new freeze, only once the plan adopted it), model pinned, a budget is set and not yet reached (not for `smoke`), agent user passes the isolation probes, CLI reports the pinned version. Creates the workspace, runs the agent headless within the time box, then the common check set |
| `bench correct <runId> [--free-text <file>]` | Run in `failed-check` | Resumes the agent session with the standard correction (or flagged free text); 1 human correction |
| `bench edit <runId> --note <text>` | Run in `failed-check`, uncommitted operator changes | Saves the diff as a manual edit (1 correction, flagged), then re-runs the checks |
| `bench check <runId>` | Run in `done-reported`, `checking` or `failed-check` | Re-runs the common check set (e.g. after a harness crash) |
| `bench resume <runId> --reason <text>` | Run in `running`, or `failed-check` after a non-zero agent exit | Continues the same agent session after a crash or usage limit; not a correction; flagged |
| `bench outage start\|end <runId> --reason <text>` | Active run | Logs an outage interval (excluded from time); a closed outage over 30 min returns exit 1 and requires a restart |
| `bench restart <runId> --reason <text>` | Active attempt 1 | New attempt from the start state; previous attempt kept; at most once per task; subject to the budget check |
| `bench flag <runId> <flag> --note <text>` | Any run | Records `intervention`, `ambiguous-task` or another flag from the data model |
| `bench recheck <runId>` | `completed` or `timed-out` run | Rebuilds the final state from `evidence/final.bundle` and runs the current check set (a before phase takes the run's start commit from the same bundle); result stored as `run.rechecked` with the manifest fingerprint, the original outcome is kept. For `baseline` and `codebase` runs, refused (exit 3) while the files differ from `manifest.json` |
| `bench review start\|finish <runId> [--issues <file>]` | `completed` or `timed-out` run | Times the review; `start` prints the task's `tasks/<id>/review-notes.md` when it has one (`reviewNotes` with `--json`); validates issues against the fixed categories; writes `evidence/review.json` |
| `bench metrics <runId>` | Run folder only | Recomputes all metrics from events and evidence; writes `run.json` metrics and `evidence/metrics.json` |
| `bench report --condition <c>` | Manifest, plan, latest attempt per task | Writes `report.json` and `report.md`: per agent (never pooled), task domains, incidents, limitations, G0 checklist. Refuses a plan whose fingerprint is not the manifest's, and runs from another task set, except a run made on a task set in the plan's `manifestHistory` whose latest recheck ran on the current one: counted with its original outcome, listed with the version it ran on and the recheck result (an incident when they disagree) |
| `bench status --condition <c>` | Plan + runs | State per planned task, elapsed vs time box, next task per agent |

## Common check set (on agent exit, `check`, `edit`, `recheck`)

1. `pnpm install --frozen-lockfile`
2. `pnpm typecheck`
3. `pnpm test`
4. Acceptance: per-run Mailpit (image pinned by digest in `config/images.json`), fresh
   `docker compose -p <runId>` stack in the agent lane's port range, wait for `/health`, Playwright
   specs of the task, teardown (`down -v --rmi local`, so no volume or built image is left)
   - Two-phase check, when the task has a `before/` folder (research R8): the run's start commit is
     written with `git archive` into an operator-only temporary folder outside the workspace and
     brought up first on the same project; the `before/` specs run on it; `down` WITHOUT `-v`; the
     workspace is built with `up -d --build` on the same project, so on the same database volume;
     then the acceptance specs. Both phases get the same fresh `BEFORE_STATE_FILE`. A before failure
     fails this step (marked with a `bench:` line in its log) and the workspace is not built. The
     step keeps one result and one log
5. Semgrep with `config/semgrep-rules.yml`: fail on any new high-severity finding vs the start state

If install fails, steps 2–5 are recorded as skipped. `check.finished.passed` is true only when all
five pass. Results that turn green after the time box are recorded as `timebox.exceeded`.
