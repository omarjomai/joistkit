# Quickstart: validating spec 005

How to prove the feature works once it is implemented. Contracts: `contracts/cli-verify.md`,
`contracts/check-list.md`, `contracts/evidence-report.md`, `contracts/seeded-violations.md`.

## Prerequisites

- Windows host: Node 24, pnpm 12.8.1 (typecheck and unit tests).
- WSL copy of the toolkit (`bash scripts/sync-wsl.sh`): Docker, Semgrep 1.180.0 (already
  installed), for the end-to-end suite and verify itself.

## 1. Toolkit checks

```text
pnpm typecheck
pnpm test
```

Expected: both exit 0. The unit tests include the check-list validation, the runner with stub
commands (missing tool, timeout, unreadable output, exit 0 with findings), each adapter on recorded
tool output, report determinism, the lint plugin's rule cases and the check programs on fixtures.

## 2. A new app passes its CI and verify (WSL)

```text
node packages/cli/src/main.ts new demo --profile web-business
cd demo && pnpm install --frozen-lockfile
bash scripts/ci.sh
node <toolkit>/packages/cli/src/main.ts verify
```

Expected: CI prints steps 0 to 17 and `CI passed: steps 0–17.`; verify exits 0 and writes
`.codebase/verify-report.json` and `.codebase/verify-report.md`. The rules table shows rules 1, 3
(type level), 5, 6, 7, 8, 9, 10 as passed and rules 2, 3 (graph half), 4, 11, 12 and the location
checks as not built yet. Run verify again: the reports are identical above "Run details". Time the
run against 5 minutes (SC-006). Start the app yourself first (`docker compose up -d`, port 3000):
CI and verify still pass on port 3100 and leave your containers running.

## 3. Seeded violations

```text
pnpm test:e2e        # in the WSL copy
```

Expected: every case of `contracts/seeded-violations.md` passes: the owning check fails naming the
rule and file, and passes again once the case is removed; the per-step CI cases fail at their step;
one verify run reports several violations at once; the hidden-scanner case reports "could not run".

## 4. Earlier specs still pass

The same end-to-end run includes the suites of 003, 004 and 004b on template version 4, with 003's
step-list test updated to the list-driven steps.

## 5. Evidence

Record in `evidence.md`: the commands above with environment, exit status and date (bootstrap
evidence, still required until spec 005b is Done), Semgrep and jscpd results for the toolkit, the
determinism hash on Windows and WSL, and the Markdown summary of a fresh app's verify report.
