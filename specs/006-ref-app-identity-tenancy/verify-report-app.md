# Verify report: team-tasks

**Result: passed** (19 passed, 0 failed, 0 could not run; 6 not built yet)

- Target: app `team-tasks`, profile web-business, template version 6, toolkit 0.1.0
- Tools: docker 5.1.3, node 24.18.0, pnpm 12.8.1, semgrep 1.180.0
- Checked files: 178, fingerprint `b6fbbdfb4084b77af0b9bcb6d41cf59db5a6aeed522634a7c24bf82b2b339e3e` (sha256 of the "sha256, two spaces, path" lines of every file that `.gitignore` does not ignore)

## Rules

| Rule | Result | Checked by |
| --- | --- | --- |
| 1 | passed | boundaries |
| 2 | not built yet | spec 011 |
| 3 (type level) | passed | typecheck-api, app-loads |
| 3 (graph half) | not built yet | spec 011 |
| 4 (isolation test) | passed | isolation |
| 4 (static guard) | not built yet | spec 005b |
| 5 | passed | generated-current, lint, boundaries |
| 6 | passed | lint, boundaries |
| 7 | passed | boundaries |
| 8 | passed | lint (known gaps (style objects, style sheets, more forms) are closed by spec 005b) |
| 9 | passed | duplication |
| 10 | passed | security |
| 11 | not built yet | spec 005b |
| 12 | not built yet | spec 010 |

Not built yet outside the twelve rules: locations (spec 005b)

## Checks

| Step | Check | Command | Exit | Result |
| --- | --- | --- | --- | --- |
| 1 | install | `pnpm install --frozen-lockfile` | 0 | passed |
| 2 | build-contracts | `pnpm exec tsc -p tsconfig.json` (in packages/contracts) | 0 | passed |
| 3 | typecheck-api | `pnpm exec tsc -p tsconfig.json` (in apps/api) | 0 | passed |
| 4 | app-loads | `pnpm exec codebase-check app-loads apps/api --report .codebase/tmp/app-loads.json` | 0 | passed |
| 5 | generated-current | `pnpm exec codebase-gen --check` (in apps/api) | 0 | passed |
| 6 | typecheck-web | `pnpm exec tsc -p tsconfig.json --noEmit` (in apps/web) | 0 | passed |
| 7 | lint | `pnpm exec eslint . --format json-with-metadata --output-file .codebase/tmp/lint.json` | 0 | passed |
| 8 | boundaries | `pnpm exec codebase-check boundaries --report .codebase/tmp/boundaries.json` | 0 | passed |
| 9 | duplication | `pnpm exec codebase-check duplication --report .codebase/tmp/duplication.json` | 0 | passed |
| 10 | security | `pnpm exec codebase-check security --report .codebase/tmp/security.json` | 0 | passed |
| 11 | silencing | `pnpm exec codebase-check silencing --report .codebase/tmp/silencing.json` | 0 | passed |
| 12 | unit-tests | `pnpm exec vitest run --reporter=default --reporter=json --outputFile.json=.codebase/tmp/unit-tests.json` | 0 | passed |
| 13 | module-tests | `pnpm exec vitest run --config vitest.db.config.ts --exclude apps/api/test/isolation.db.test.ts --exclude apps/api/test/permissions.db.test.ts --reporter=default --reporter=json --outputFile.json=.codebase/tmp/module-tests.json` | 0 | passed |
| 14 | isolation | `pnpm exec vitest run --config vitest.db.config.ts apps/api/test/isolation.db.test.ts apps/api/test/permissions.db.test.ts --reporter=default --reporter=json --outputFile.json=.codebase/tmp/isolation.json` | 0 | passed |
| 15 | image | `docker compose build` | 0 | passed |
| 16 | up | `docker compose up -d` | 0 | passed |
| 17 | healthy | `bash scripts/wait-healthy.sh` | 0 | passed |
| 18 | e2e | `pnpm exec playwright test --reporter=list,json` | 0 | passed |
| 19 | down | `docker compose down -v --remove-orphans` | 0 | passed |

## Notes (listed, not failing)

### security

| Rule | Where | Message |
| --- | --- | --- |
| rule 10 | pnpm-workspace.yaml:1 | This pnpm workspace configuration does not set a minimum release age. Newly published packages can be malicious or unstable. Add `minimumReleaseAge: 10080` (minutes) to wait at least seven days before installing newly published package versions. Added in: v10.16.0 Reference: https://pnpm.io/settings |

## Run details

- Started: 2026-12-10T23:54:36.300Z
- Duration: 139.4 s on linux
- install: 0.1 s
- build-contracts: 0.5 s
- typecheck-api: 2.3 s
- app-loads: 0.8 s
- generated-current: 1.1 s
- typecheck-web: 1.6 s
- lint: 1.3 s
- boundaries: 0.7 s
- duplication: 0.2 s
- security: 10.3 s
- silencing: 0.1 s
- unit-tests: 2.3 s
- module-tests: 75.1 s
- isolation: 11.8 s
- image: 1.3 s
- up: 3.7 s
- healthy: 6.0 s
- e2e: 7.4 s
- down: 11.2 s
