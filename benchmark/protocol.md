# Benchmark protocol

This document explains the measurement protocol of spec 002. It adds no rule of its own: every rule
below is enforced by `bench` (see `harness/src/`). Commands: `specs/002-benchmark-baseline/contracts/bench-cli.md`.

## 1. The task set

- 10 tasks: 3 create app (T01–T03), 4 add feature (T04–T07), 3 change feature (T08–T10).
- Each task has a contract (`tasks/<id>/contract.md`), black-box acceptance checks
  (`tasks/<id>/acceptance/`), a start state (empty or a seed variant) and a reference solution.
- `bench validate-task` proves each check fails on the start state, passes on the reference within
  10 minutes, and that the seed passes its own suite. `bench freeze` then records a fingerprint of
  every contract, check, seed and config file. `bench run` refuses to start if any file changed.
- Changing anything after freeze needs a new manifest version, and `bench run` then refuses the plan
  until it adopts that version (§6). Runs stay tied to the fingerprint they ran on. The report
  accepts runs made on an earlier version of the plan only once they have been rechecked on the
  current one, and refuses any other mix.

## 2. What an agent receives

Only `TASK.md` (the contract without reference and effort mix), `STACK.md` (`stack-profile.md`) and
the start state, with no git history. The fixed prompt is:
"Implement the task in TASK.md using the stack in STACK.md. Report done when finished."

Agents run headless with an empty configuration home, a pinned version and model, each as its own
Linux user. `bench run` refuses to start when the installed version differs from the pinned one, or
when the agent user can read the kit, `/mnt/c`, the operator's home or the other agent's work. A
workspace is closed to its agent once the run ends. Agent users can use Docker, which is
root-equivalent: the isolation prevents accidental reads, not a deliberate escape.

## 3. Time boxes

| Category | Time box |
| --- | --- |
| Create app | 8 hours |
| Add feature | 3 hours |
| Change feature | 2 hours |

The clock starts when the contract is handed to the agent and stops when the common check set
passes. Logged outages are excluded. A run that is not green when its time box ends, including a run
whose checks turn green only after it, is recorded as not completed with time = time box, and stays
in the results.

## 4. Common check set (same in both conditions)

1. `pnpm install --frozen-lockfile`
2. `pnpm typecheck`
3. `pnpm test`
4. Acceptance: fresh app stack, per-run mail catcher, health wait, the task's Playwright checks
5. Security: no new high-severity Semgrep finding versus the start state (frozen rule set)

Codebase-specific architecture checks are not part of this set; Phase 4 reports them separately.

## 5. The 9 metrics

| Metric | How it is measured |
| --- | --- |
| Time to working feature | Wall clock from `run.started` to the first passing check, minus outages; time box if not completed |
| Agent-written share | Non-trivial added lines in the final diff that an agent tool call produced, divided by all non-trivial added lines (lockfiles, build output and binaries excluded). Tool calls are replayed over file contents, starting from the start state, so a fragment edit counts the whole line it changed |
| First-pass success | The first check after the agent's first "done" passes |
| Human corrections | Corrections sent plus manual edits recorded after the first "done" |
| Rework | Distinct agent-written lines later removed by the agent or a manual edit, excluding start-state lines (same replay as above) |
| Duplicated blocks | jscpd clones at final minus start, per 1,000 changed lines |
| Security findings | New high and medium Semgrep findings, per 1,000 changed lines |
| Review time | Minutes between `bench review start` and `finish`, plus issues by category (`review-checklist.md`). `bench review start` also prints the task's `review-notes.md` when it has one: what the reviewer checks in the code because no black-box check can (for example T04's 7-day invitation expiry) |
| Cost | Tokens from the transcript; spend = tokens × the frozen price table (API-equivalent) |

`bench metrics` recomputes all of them from the run folder alone; running it twice gives identical
output.

## 6. Operator actions during a run

| Situation | Action | Counted as |
| --- | --- | --- |
| Checks fail after "done" | `bench correct <runId>` sends the standard message (failing checks + the last 50 lines of the first failing log). Respond within 5 minutes | 1 human correction |
| The standard message cannot unblock the agent | `bench correct <runId> --free-text <file>` | 1 correction, flagged |
| You fixed something by hand | `bench edit <runId> --note "..."` | 1 correction, flagged |
| Agent crashed or hit a usage limit | `bench resume <runId> --reason "..."` | Not a correction; flagged |
| Registry or model service down | `bench outage start|end <runId> --reason "..."` | Paused time; over 30 minutes requires a restart |
| Run cannot continue | `bench restart <runId> --reason "..."` | New attempt from the start state; allowed once per task |
| Task found ambiguous mid-run | `bench flag <runId> ambiguous-task --note "..."`; do not edit the contract | Flagged; if unfair, replace the task before G0 |
| Acceptance check found wrong | Fix it, re-validate, freeze a new version, adopt it in the plan, then recheck every run made on an earlier version (steps below) | Original outcome and metrics kept; recheck result stored with the run and listed in the report |

Mid-run hints are not possible: agents run headless until they report done.

Fixing an acceptance check after the freeze:

1. Fix the check in `tasks/<id>/acceptance/` (or `before/`).
2. `bench validate-task --all`. Freeze requires every task to be validated on the current files, so
   all ten are validated again, not only the fixed one.
3. `bench freeze --bump patch` (the default bump is major), then `bench verify-set`.
4. `bench plan --condition <c> --adopt-manifest --reason "<what was wrong>"`. The plan keeps its seed
   and order, takes the new fingerprint and version, and keeps the old fingerprint, version, date
   and reason in its history. Until this step, `bench run` refuses to start.
5. `bench recheck <runId>` on every completed or timed-out run of the condition made on an earlier
   version, for all tasks, not only the fixed one; a run still active then is rechecked once it
   ends. `bench recheck` refuses while the files differ from the manifest.
6. `bench report --condition <c>` counts such a run only if its version is in the plan history and
   its latest recheck ran on the current version. It keeps the original outcome and metrics, lists
   the run with the version it ran on and the recheck result, and records an incident when the
   recheck disagrees with the original outcome. Runs from any other task set are refused.

## 7. Agent updates

Auto-update is disabled in each agent configuration and every run records the version the CLI
reports. If an update is forced, keep an agent's runs only if at least 8 of its 10 were on one
version; otherwise repeat the affected runs on the new version. The report flags this rule.

## 8. Baseline plan

`bench plan --condition baseline` draws a random task order per agent from a recorded seed. Two
lanes run at the same time, one per agent, each in its own order and port range. Runs record
whether the other lane was active.

Before the first run, `bench budget --condition baseline --usd <amount> --note "<basis>"` sets the
spend cap. `bench run` refuses a new attempt (first or restart) without a cap, or once the
API-equivalent spend of all attempts has reached it. A running attempt is never stopped for
budget reasons: the cap is checked only when an attempt starts. Raising the cap is a recorded
decision, kept in the budget history.

## 9. Evidence

Each attempt keeps its event log, raw and normalized transcripts, diffs, check logs, scanner
reports, a git bundle of the final workspace, and the review. Secrets are redacted before storage.
Evidence is kept until the Gate 4 decision is recorded.

## 10. Phase 4 comparison (executed by spec 014)

Per agent, separately:

1. Build Codebase-condition seeds for the add and change tasks; each must pass the same seed suites.
2. If the agent version is the same as in the baseline: run all 10 tasks with Codebase
   (`--condition codebase`) and compare with this baseline.
3. If the agent version changed: run a random half without Codebase on the new version and the
   other half with Codebase, then swap the halves in a second round, so both conditions are measured
   on the same version for every task.
4. Compare per-category medians and totals. Speed-up = baseline time ÷ Codebase time. Each v1 target
   from the constitution is evaluated per agent, against same-version results when available.
5. Never pool agents. Gate 4 must state whether both agents or one must meet the targets.
