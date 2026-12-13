# Bootstrap evidence: 002 Benchmark and Baseline

Required by constitution v1.1.0, Principle V "Bootstrap evidence (temporary)": until
`codebase verify` exists (spec 005), every change carries the commands run, their exit status and
the date. A change with any failing or missing item MUST NOT be reported done.

**Scope**: the benchmark kit code in `benchmark/harness/` (including `harness/e2e/`) and
`benchmark/tasks/` (task T066).

**Status**: COMPLETE for the kit as of 2026-12-08 (run ending 09:06 UTC). Every item of the latest run passes
in WSL, the target platform. Re-run after any further change to the kit.

## Run of 2026-12-08 (ended 09:06 UTC, about 3 minutes), WSL2 Ubuntu (kernel 6.18.58.1), Node v24.18.0, pnpm 12.8.1, Semgrep 1.180.0

Changes covered: marker variants in `scripts/build-seed.sh` (a variant file with no diff tags the
reference commit); the T03 and T09 contract edits (owner decisions of 2026-12-08); the seed variants
(T030) in `reference/S1-backoffice.variants/` and `reference/S2-workflow.variants/`; the reference
patches `tasks/T08/reference.patch`, `tasks/T09/reference.patch`, `tasks/T10/reference.patch`.

| Check | Command | Exit | Result |
| --- | --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | 0 | |
| Typecheck | `pnpm typecheck` | 0 | No errors |
| Unit tests | `pnpm test` | 0 | 7 files, 38 tests passed |
| End-to-end tests | `pnpm test:e2e` | 0 | 2 files, 9 tests passed in 91.4 s |
| Duplication | `node_modules/.bin/jscpd --config config/jscpd.json --reporters json --output <tmp> harness tasks` | 0 | 0 clones in 51 files (4,727 lines) |
| Security | `semgrep scan --config config/semgrep-rules.yml --metrics=off --disable-version-check --json --quiet harness tasks scripts` | 0 | 0 findings in 61 files; the same partial parse of `scripts/check-env.sh`, not a finding |
| Task validation | `node harness/src/cli.ts validate-task T01` and `T02` (WSL kit copy, new bundles) | 0 | Both fail on the empty start and pass on their reference: T01 in 85 s, T02 in 107 s |
| Contracts load | `loadTask` and `renderTaskForAgent` for T01–T10 | 0 | All ten parse; T03 AC6 and T09 vocabulary render as edited |

T030 verification (session scripts, run in WSL; `validate-task` cannot prove T030 yet, because the
acceptance checks for T04–T10 and the seed suites do not exist):

| Check | Result |
| --- | --- |
| Bundles | `build-seed.sh` run twice per seed gives identical bundles: `S1-backoffice.bundle` (tags reference, T04, T05, T06, T08, T10) and `S2-workflow.bundle` (tags reference, T07, T09) |
| Materialization | Every start state, and every reference plus `reference.patch`, materialized with the harness's own `materializeStart`; the T08, T09 and T10 start states are identical to the reference |
| Static, per tree | Frozen install; regenerated API client identical to the committed one; `db:generate` finds no schema change; typecheck; unit tests (T04 11, T05 10, T06 9, T07 10, T08 14, T09 13, T10 15 passing) |
| T01 checks on S1 trees | T04 start fails exactly AC2, the coordinator AC3, AC5 and AC7 (they need invitations); T05 start fails exactly AC7; T06 start and the T08 reference pass all 8 |
| T02 checks on S2 trees | T07 start passes all 7; the T09 reference fails exactly AC7 (it now ends "Awaiting payment", as intended) |
| API proofs | T04, T05 and T06 starts answer 404 for the removed feature and keep the others; T07 start leaves a live auction open 20 s after its end and accepts a late bid; T08 reference refuses a coordinator's delete with 403 and keeps the volunteer |
| Upgrade proofs | T09: auctions closed on the reference become "Awaiting payment" (with a winner) or stay "Closed" after the patched build on the same database; only the owner can mark paid; filters work. T10: missing and invalid numbers saved on the reference show "Needs update", a spaced valid number is normalized, invalid input is refused, dashes are removed |
| Semgrep, per tree | 1 finding in every tree, the accepted `pnpm-minimum-release-age` (medium) |
| jscpd, per tree | Clones outside the generated client: 3 (S1 reference, T04, T08, T10), 2 (T05), 0 (T06, T07, T09) |

## Run of 2026-10-19 (UTC 19:43–19:46), WSL2 Ubuntu (kernel 6.18.54.1), Node v24.18.0, pnpm 12.8.1, Semgrep 1.180.0

Changes covered: the auction helpers (`tasks/_support/auctions.ts`) and the T02 checks
(`tasks/T02/acceptance/auctions.spec.ts`).

| Check | Command | Exit | Result |
| --- | --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | 0 | |
| Typecheck | `pnpm typecheck` | 0 | No errors |
| Unit tests | `pnpm test` | 0 | 7 files, 38 tests passed |
| End-to-end tests | `pnpm test:e2e` | 0 | 2 files, 9 tests passed in 98.6 s |
| Duplication | `node_modules/.bin/jscpd --config config/jscpd.json --reporters json --output <tmp> harness tasks` | 0 | 0 clones in 51 files (4,727 lines) |
| Security | `semgrep scan --config config/semgrep-rules.yml --metrics=off --disable-version-check --json --quiet harness tasks scripts` | 0 | 0 findings in 58 files; the same partial parse of `scripts/check-env.sh`, not a finding |
| Task validation | `node harness/src/cli.ts validate-task T02` | 0 | Fails on the empty start, passes on the R2 reference (7 of 7 checks) in 102 s |
| Check sensitivity | T02 AC4 and AC5 against a copy of R2 that accepts a second bid of the same amount | n/a | Both fail, as they must: the 105 bid is accepted (AC4), and the tie sends an outbid email (AC5) |

Reference app R2 (`reference/S2-workflow`, the reference for T02 and the start state of T07 and
T09): typecheck and 10 unit tests pass; API smoke test in Docker passed (members and password links,
transitions and permissions, bid rules, 3 rounds of concurrent equal bids with one accepted each
time, outbid and "you won" emails, automatic close with and without bids, a past-due draft left
alone, cross-house 404). Semgrep: the same accepted medium finding as R1 (`pnpm-minimum-release-age`);
jscpd: 10 clones, all inside the generated API client. Seed bundle `seeds/S2-workflow.bundle`
(tag `reference`).

## Run of 2026-10-19 (UTC 19:05–19:07), WSL2 Ubuntu (kernel 6.18.54.1), Node v24.18.0, pnpm 12.8.1, Semgrep 1.180.0

Changes covered: the `origin` field (schema, report); the acceptance helpers (`tasks/_support/app.ts`,
new `tasks/_support/backoffice.ts`) and the T01 checks; kept validation logs and container logs
captured on failure (`harness/src/manifest.ts`, `harness/src/checks.ts`); the harness umask fix
(`harness/src/workspace.ts`, `harness/src/cli.ts`, `harness/e2e/lifecycle.e2e.ts`);
`scripts/build-seed.sh`.

| Check | Command | Exit | Result |
| --- | --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | 0 | |
| Typecheck | `pnpm typecheck` | 0 | No errors |
| Unit tests | `pnpm test` | 0 | 7 files, 38 tests passed |
| End-to-end tests | `pnpm test:e2e` | 0 | 2 files, 9 tests passed in 97.5 s (now under the harness umask) |
| Duplication | `node_modules/.bin/jscpd --config config/jscpd.json --reporters json --output <tmp> harness tasks` | 0 | 0 clones in 49 files (4,387 lines) |
| Security | `semgrep scan --config config/semgrep-rules.yml --metrics=off --disable-version-check --json --quiet harness tasks scripts` | 0 | 0 findings in 56 files; 1 partial parse of `scripts/check-env.sh` (Semgrep's Bash parser), not a finding |
| Task validation | `node harness/src/cli.ts validate-task T01` | 0 | Fails on the empty start, passes on the R1 reference (8 of 8 checks) in 81 s |

Reference app R1 (`reference/S1-backoffice`, the start state of six tasks): frozen install, typecheck
and 13 unit tests pass; Semgrep: 1 medium finding (`pnpm-minimum-release-age`: a 7-day window
rejects this toolchain's recent transitive releases, so pnpm's default window is kept); jscpd: 24
clones, 21 of them inside the generated API client.

## Run of 2026-10-18 (UTC 12:05–12:07), WSL2 Ubuntu (kernel 6.18.54.1), Node v24.18.0, pnpm 12.8.1, Semgrep 1.180.0

Changes covered: the spend cap (`harness/src/budget.ts`, `bench budget`, the budget check in
`bench run`, budget and spend in the report); the agent toolchain and login checks in
`scripts/check-env.sh`; the line-ending test; and 24 files converted from CRLF to LF. The previous
run at 12:02 failed `scripts/check-env.sh` in WSL because of CRLF endings introduced by edits made
on Windows.

| Check | Command | Exit | Result |
| --- | --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | 0 | |
| Typecheck | `pnpm typecheck` | 0 | No errors |
| Unit tests | `pnpm test` | 0 | 7 files, 38 tests passed |
| End-to-end tests | `pnpm test:e2e` | 0 | 2 files, 9 tests passed in 113.5 s |
| Duplication | `node_modules/.bin/jscpd --config config/jscpd.json --reporters json --output <tmp> harness tasks` | 0 | 0 clones in 47 files (4,106 lines) |
| Security | `semgrep scan --config config/semgrep-rules.yml --metrics=off --disable-version-check --json --quiet harness tasks` | 0 | 0 findings, 0 errors, 40 files scanned |
| Shell syntax | `bash -n scripts/check-env.sh scripts/setup-isolation.sh` (in WSL) | 0 | OK; `check-env.sh` runs, and its RAM check was fixed to round (16 GB passes) |

## Run of 2026-10-18 (UTC 11:18–11:20), WSL2 Ubuntu (kernel 6.18.54.1), Node v24.18.0, pnpm 12.8.1, Semgrep 1.180.0

Changes covered: metric replay (`harness/src/metrics/replay.ts`, attribution and rework
rewritten), end-to-end tests (`harness/e2e/`), the Chromium check in `scripts/check-env.sh`. The kit
was synced to `~/bench-kit-test` (excluding `node_modules` and `results`).

| Check | Command | Exit | Result |
| --- | --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | 0 | |
| Typecheck | `pnpm typecheck` | 0 | No errors |
| Unit tests | `pnpm test` | 0 | 5 files, 34 tests passed |
| End-to-end tests | `pnpm test:e2e` | 0 | 2 files, 9 tests passed in 104.7 s |
| Duplication | `node_modules/.bin/jscpd --config config/jscpd.json --reporters json --output <tmp> harness tasks` | 0 | 0 clones in 44 files (3,940 lines) |
| Security | `semgrep scan --config config/semgrep-rules.yml --metrics=off --disable-version-check --json --quiet harness tasks` | 0 | 0 findings at any severity, 0 errors, 39 files scanned |

## Run of 2026-10-16, WSL2 Ubuntu, Node v24.18.0, pnpm 12.8.1

| Check | Exit | Result |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | |
| `pnpm typecheck` | 0 | No errors |
| `pnpm test` | 0 | 31 tests passed |
| `node harness/src/cli.ts verify-set` / unknown command | 1 / 2 | As specified |
| jscpd (`harness tasks`) | 0 | 0 clones in 39 files, after consolidating the agent launch code into `harness/src/agents/launch.ts`. The first run that day found 3 clones (25 lines) |
| Semgrep 1.180.0 via `semgrep/semgrep@sha256:529ee8a2…845c3` | 0 | 0 findings, 0 errors, 34 files |

## Notes

- Semgrep rules are the frozen snapshot: 598 rules in `config/semgrep-rules.yml`, created
  2026-10-02.
- Semgrep is installed for the operator without sudo: a venv at `~/.venvs/semgrep`, linked as
  `~/.local/bin/semgrep`.
