# Testing the benchmark kit

The kit is tested at two levels. Unit tests check every metric and record rule on small fixtures
and run anywhere. End-to-end tests drive the real harness through a complete run inside WSL.
Neither level uses a real model: the baseline runs themselves are the only place real agents work.

| Suite | Command | Where | Time | Count |
| --- | --- | --- | --- | --- |
| Unit | `pnpm test` | Any OS with Node 24 and git; the three tests that extract trees with tar (two in `acceptance.test.ts`, one in `workspace.test.ts`) run on Linux/WSL only (skipped on Windows) | about 1 s | 94 tests in 13 files |
| End-to-end | `pnpm test:e2e` | WSL2 with Docker, Semgrep, pnpm, git | about 2 min | 9 tests in 2 files |

Latest results: [specs/002-benchmark-baseline/evidence.md](../specs/002-benchmark-baseline/evidence.md).

## Unit tests (`harness/tests/`)

Counts as of 2026-12-08 (`vitest run` in WSL).

| File | Tests | Proves |
| --- | --- | --- |
| `metrics.test.ts` | 13 | Time excludes outages and caps at the time box; first pass and corrections are counted from the right events; attribution separates agent-written from generated lines, including fragment edits and edits to start-state files; rework counts later-removed agent lines but never seed lines; duplication and security use final minus start per 1,000 lines; cost prices every model and refuses unknown ones; both transcript normalizers (Claude Code stream-json, Codex rollouts); metrics recomputed from a run folder are byte-identical |
| `manifest.test.ts` | 18 | Freeze rules (3/4/3 split, 40/30/30 ± 10 mix); fingerprints detect a one-byte change in a contract, a check, a seed or a config, and added files; SMOKE is excluded; `freeze` accepts a validated set and refuses one never validated, a task that failed any of the four validation results, a result recorded before the before step existed, and a result taken before the latest file change; `config/images.json` is fingerprinted |
| `acceptance.test.ts` | 18 | The acceptance runner, with Docker, Mailpit and Playwright replaced by a stand-in (`fake-docker.ts`, which also tracks the app images Compose builds, tagged or left untagged by a rebuild): command order, ports per lane, Mailpit from `config/images.json` pinned by digest, teardown after every failure with `down -v --remove-orphans --rmi local`, so no built app image is left, container logs kept on failure; a `BEFORE_STATE_FILE` left in the operator's shell never reaches a task without `before/`. Two-phase check (research R8): before specs on the start tree, `down` without `-v` (with `--rmi local`), candidate on the same project and volume, one fresh `BEFORE_STATE_FILE` per run (never the shell's), removed after; a before failure fails the step and the candidate is never built. With real git: `bench run`/`check` take the start tree from the workspace's start commit, `bench recheck` from a clone of `final.bundle`, outside the workspace and removed after; a missing start commit fails the step without throwing |
| `validate.test.ts` | 10 | `validate-task` with the same stand-in: passes a check that fails on the start state and passes on the reference (patch applied), fails one that passes on the start state or fails on the reference, requires the seed suite on seeded starts and refuses a missing suite, runs no suite for an empty start, runs `before/` on the start state in both checks and requires it, refuses `before/` on an empty start, writes `validation.json` keeping other entries; its start, seed and reference builds leave no app image |
| `plan.test.ts` | 6 | `bench plan --adopt-manifest` (protocol §6): a new plan records the task set version with an empty history; adopting a re-frozen set keeps seed, order, creation date and machine and appends the replaced set to `manifestHistory`, twice in a row; refused without a plan, when the files do not match the manifest, when the plan already uses the set, for smoke, or without a reason; the report counts a run from the replaced set only after a recheck on the new set |
| `report.test.ts` | 11 | Per-agent medians and totals (never pooled), timed-out runs at their time box, refusal to mix metric versions or task sets, the 8-of-10 version rule, task domains in the report. Runs on a task set the plan replaced: counted with their original outcome and listed in `earlierSetRuns` and `report.md`; an incident when the recheck disagrees; refused until their latest recheck ran on the current set (a recheck on an intermediate set does not count), refused when made on a set the plan never used, and the report refuses a plan not moved to the current set; rechecks read from the event log |
| `lifecycle.test.ts` | 4 | `bench recheck` in a throwaway kit (real manifest, bundles and events; the check set stubbed): `recheck()` itself refuses files that do not match `manifest.json`, before restoring or checking anything, with the CLI's message and exit code (also checked through `cli.ts`); once the fix is frozen it rechecks and records the new fingerprint; smoke runs are not guarded |
| `workspace.test.ts` | 1 | A materialized tree's files get the extraction time, not the commit date (research R7); a control extraction without `-m` keeps the commit date. Linux/WSL only |
| `support.test.ts` | 2 | `tasks/_support/app.ts`: `acceptDialogs` registers one dialog handler per page however often it is called (`newSession()` then a sign-in), so a dialog is accepted exactly once |
| `schemas.test.ts` | 5 | Phase 4 records (`codebase` condition, agent version kept), run-id parsing, reproducible seeded plans, task contract validation |
| `budget.test.ts` | 3 | Spend cap: refusal without a budget, spend summed over every attempt including restarts, refusal once the cap is reached, budget history kept, no budget for smoke runs |
| `line-endings.test.ts` | 1 | Every kit text file uses LF line endings (CRLF breaks the shell scripts in WSL) |
| `isolation.test.ts` | 2 | Agents launch through `sudo -n -u <agent user>` with only named variables passed, and secrets never appear in the command line; the probe covers the kit, `/mnt/c`, the operator home and the other agent |

## End-to-end tests (`harness/e2e/`)

### `lifecycle.e2e.ts`: one complete SMOKE run

A stand-in agent (`fixtures/fake-claude.mjs`) prints Claude Code's stream-json events and edits
files the way an agent would. Its first session ships two bugs: a heading typo, and a container
that runs as root (a high-severity Semgrep finding). It also runs a small generator script, whose
output must count as generated. The resumed session fixes both bugs with fragment edits.

Everything else is the real harness, in-process, against a throwaway kit (`kit.ts`) built from the
real frozen configs:

| Step | Asserted |
| --- | --- |
| `bench run` | Workspace from the start state; agent launched; the 5-step common check set runs for real: `pnpm install --frozen-lockfile`, typecheck, tests, acceptance (Docker Compose stack, per-run Mailpit, Playwright), Semgrep. Only acceptance and security fail, and the finding is `missing-user` |
| `bench correct` | Standard correction sent; same session resumed (`fake-session-1`); checks pass; `run.completed` |
| Finalize | Final bundle, diff, both transcripts, scanner reports and check logs stored; workspace closed (mode 700) |
| Review | Timed review with the fixed categories |
| Metrics | Recomputed identically twice; first pass false; 1 correction; rework 1; agent-written share exactly (changed − 2) / changed; no new high findings; cost $0.0783 from known token counts |
| `bench recheck` | Final state rebuilt from the bundle and re-checked green |
| Second `bench run` | Refused: the task already has an attempt |

The only part replaced is the switch to the agent's Linux user (`isolation.ts` is mocked). That
switch needs the one-time sudo setup, and the next test covers it unmocked.

Measured on 2026-10-18: 40 changed lines, agent-written share 0.95, rework 1, about 1 minute to
working. Before the replay fix (see below), the same run scored 0.90 with no rework.

### `isolation-guard.e2e.ts`: the guard, with nothing mocked

`bench run` must refuse to start when the agent is not isolated, and must do so before creating
any workspace (exit code 3). Without `scripts/setup-isolation.sh` the agent user does not exist,
and the probe reports that it cannot run commands as that user. After setup, the test makes its
kit world-readable on purpose, and the probe must report the leak instead. The test stays
meaningful before and after setup.

## Running the end-to-end tests

Inside WSL, in the kit copy `~/bench-kit` on the Linux filesystem, where every `bench` command
runs (decision T079, `specs/002-benchmark-baseline/readiness.md`). The Windows `node_modules`
contains Windows-only binaries, and `/mnt/c` is slow. `scripts/sync-kit.sh in` copies the Windows
tree (the source of record) without `node_modules` or outputs, and installs the Linux dependencies.

```bash
cd <repo>/benchmark                        # the Windows tree, as seen from WSL
bash scripts/sync-kit.sh in                 # KIT_SRC defaults to this kit; run from the copy, to the one recorded at the last `in`
cd ~/bench-kit && pnpm test && pnpm test:e2e
```

Requirements: Node 24, pnpm (`corepack enable pnpm`), Docker with Compose, Semgrep 1.180.0, git.
The tests use temporary folders under `/tmp`, host ports 41000–41002, the image `node:24-alpine`,
and the Mailpit image pinned by digest in `config/images.json` (`kit.ts` copies that file into its
throwaway kit, so the tests use the same pin as real checks). They do not need a Playwright browser, because
their acceptance checks use HTTP requests only. The real SMOKE and benchmark checks drive pages,
so a real run needs Chromium (`check-env.sh` checks for it).

## Bugs the tests found

| Date | Found by | Problem | Fix |
| --- | --- | --- | --- |
| 2026-10-16 | jscpd on the kit | The two agent adapters duplicated their launch code (3 clones) | Shared `harness/src/agents/launch.ts` |
| 2026-10-18 | `lifecycle.e2e.ts` | Attribution and rework matched tool-input text against whole lines, but Claude Code edits send line fragments. Every Claude Code edit counted as generated and never as rework, while Codex patches (whole lines) counted correctly, a bias between the two agents | `harness/src/metrics/replay.ts` replays tool calls over file contents, starting from the start state read from `final.bundle` |
| 2026-10-18 | `lifecycle.e2e.ts` | The Playwright browser was missing, and `check-env.sh` did not check for it | `check-env.sh` checks Chromium; task T063 installs it |
| 2026-10-18 | Evidence run in WSL | 24 files edited on Windows had CRLF line endings, and `check-env.sh` failed in WSL with a syntax error | Converted to LF; `line-endings.test.ts` keeps them that way |
| 2026-10-18 | `check-env.sh` in WSL | The RAM check rounded 15.6 GB down to 15, so `memory=16GB` failed | The check rounds to the nearest GB |
| 2026-12-08 | Writing the acceptance checks (T031–T034) | Seed commits share one fixed date and extracted files kept it, so Docker's build-context transfer reused a same-size file from another variant's build | Trees are extracted with `tar -xmf` (extraction time); `workspace.test.ts` |
| 2026-12-08 | Writing the acceptance checks | `newSession()` followed by `signIn()` registered a second dialog handler on the page, and a confirmation dialog then failed with "Cannot accept dialog which is already handled" | `acceptDialogs` registers once per page; `support.test.ts` |
| 2026-12-08 | Writing the acceptance checks | Every `bench run`, `check`, `recheck` and `validate-task` left its built app image behind | The final teardown runs `down -v --remove-orphans --rmi local`; `acceptance.test.ts`, `validate.test.ts`, and an end-to-end run that left no `smoke-*` or `recheck-*` image |
| 2026-12-08 | Writing the acceptance checks | A `BEFORE_STATE_FILE` set in the operator's shell reached the specs of tasks without `before/` | `runAcceptance` removes it unless it created the file itself; `acceptance.test.ts` |
| 2026-12-08 | Writing the acceptance checks | The guard that the files match `manifest.json` was only in `cli.ts`, so a caller of `recheck()` could store a recheck under a fingerprint the files did not match | The guard is in `recheck()`; `lifecycle.test.ts` |

## Not covered by automated tests

- **Real agents.** Their headless flags and transcript formats are confirmed by the smoke runs
  (task T021), not by these tests.
- **The `sudo` user switch running an agent end to end.** It needs `scripts/setup-isolation.sh`.
  After setup, the smoke runs exercise it.
- **Page-driven acceptance checks.** They need a browser; the SMOKE runs cover them.
- **Time-box expiry, outage and restart in a live run.** These are covered by the state machine and
  metric unit tests, not by an end-to-end run.

## Bugs found while building and validating reference app R1 (2026-10-19)

| Found by | Problem | Fix |
| --- | --- | --- |
| `bench validate-task T01` | The harness umask (`007`) and `chmod o-rwx` left workspace and validation files unreadable for "other". Docker `COPY` keeps modes, so an app whose image runs as a non-root user (what Semgrep's `missing-user` rule asks for) could not read its own code. Every add/change task would have failed on its seed | Harness umask `002` (`HARNESS_UMASK`), no `o-rwx`; isolation still holds through the per-agent work root (mode 2770). `lifecycle.e2e.ts` runs under the same umask, and its stand-in app runs as `USER node` |
| Validation debugging | `validate-task` deleted its log, and failed acceptance runs kept no container output | Logs kept in `results/validation/<task>.log`; on failure, `docker compose ps` and container logs are appended before teardown |
| `_support/app.ts` review | `getByLabel('Name')` also matched "Organization name" (Playwright strict mode) | Labels matched exactly; new shared helpers |

## Known measurement limitation

The duplication metric counts clones in generated code too. In R1, 21 of 24 clones are inside the
generated API client. Duplication is measured as final minus start, and both conditions generate
API clients, so the comparison stays fair; absolute values include generated code.

## Known behavior

Semgrep prefixes a rule id with the path of the local rules file, for example
`tmp.<kit>.config.dockerfile.security.missing-user.missing-user`. Findings are matched within one
run (start vs. final scan, same path), so the metrics are unaffected. Reports show the long id.
