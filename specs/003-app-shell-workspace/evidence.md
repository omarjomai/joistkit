# Evidence: 003 App Shell and Workspace

This is the bootstrap evidence report (constitution v1.2.0, Principle V). There is one row per
command. Each row gives the environment: **Win** (Windows 11, Node 24.21) or **WSL** (Ubuntu,
Node 24.18, Docker 29).

| Task | Date | Env | Command (folder) | Exit | Result |
| --- | --- | --- | --- | --- | --- |
| T005 | 2026-12-08 | Win | `pnpm typecheck` (benchmark/) | 0 | no errors |
| T005 | 2026-12-08 | Win | `pnpm test` (benchmark/) | 0 | 12 files passed, 1 skipped; 92 tests passed, 3 skipped |
| T010 | 2026-12-08 | Win | `pnpm typecheck` (benchmark/), with root `pnpm-workspace.yaml` present | 0 | no errors (same as T005) |
| T010 | 2026-12-08 | Win | `pnpm test` (benchmark/), with root `pnpm-workspace.yaml` present | 0 | 12 files passed, 1 skipped; 92 passed, 3 skipped (same as T005) |
| T010 | 2026-12-08 | Win | both again after the root `pnpm install` (root `node_modules` present) | 0 / 0 | identical counts |
| T006 | 2026-12-08 | Win | `pnpm install` (repository root) | 0 | 178 packages, pnpm 12.8.1. pnpm added `minimumReleaseAgeExclude` for typescript-eslint 8.75.0 (newer than its release-age window) |
| T011–T017 | 2026-12-08 | Win | `pnpm exec vitest run --project cli` (root) | 0 | 57 tests passed (app-name, args, new); tests written first and seen failing before the code |
| T018–T021 | 2026-12-08 | Win | `pnpm exec vitest run --project design-system` (root) | 0 | tokens, components, patterns, eslint-config rules (pass and fail samples per rule; the starter sources pass the rules) |
| T022 | 2026-12-08 | Win | `node scripts/ds-release.ts` | 0 | 4 packages built and packed twice with identical bytes; vendored into templates/web-business/vendor/design-system/ |
| T023 | 2026-12-08 | Win | `pnpm exec vitest run` (root) | 0 | 101 tests passed (cli 60, design-system 41) |
| Phase 2 | 2026-12-08 | Win | `pnpm typecheck` (root) | 0 | no errors |
| T024/T033 | 2026-12-08 | Win | `node scripts/template-lock.ts` | 0 | lockfile written, name-independent (check in the script); pnpm added typescript-eslint 8.75.0 release-age exceptions to the template pnpm-workspace.yaml |
| US1 | 2026-12-08 | Win | `codebase new acme-portal --profile web-business` (scratch), then `pnpm install --frozen-lockfile`, `typecheck`, `lint`, `test`, `build` | 0 ×6 | 43 files; 8 shell unit tests passed; built CSS holds the design-system token classes |
| T034 | 2026-12-08 | WSL | `pnpm exec vitest run --config vitest.e2e.config.ts shell-local` (~/codebase-kit) | 0 | 7/7: V1–V2 (no file changed), db on 127.0.0.1 only, `pnpm dev` + Playwright "API healthy", 0 migrations on second start, APP_PORT and WEB_DEV_PORT conflicts named, nested generation inside the toolkit workspace |
| T048 | 2026-12-08 | Win + WSL | `node scripts/hash-shell.ts` on Windows (Node 24.21) and in WSL (Node 24.18), same toolkit tree | 0 / 0 | identical: 47 file hashes and the `--json` output hash (SC-004) |
| T047, T049 | 2026-12-08 | Win | `pnpm exec vitest run` (root) | 0 | 117 tests passed: determinism on the real template, invalid inputs as real processes with stdin closed |
| T053 | 2026-12-08 | Win | `pnpm typecheck` and `pnpm test` (toolkit root) | 0 / 0 | no type errors; 117 unit tests passed |
| T053 | 2026-12-08 | Win | fresh shell: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` | 0 ×4 | 14 shell unit tests passed |
| T053 | 2026-12-08 | WSL | `semgrep scan --config benchmark/config/semgrep-rules.yml` (spec 002 pinned rules, Semgrep 1.180.0) on packages/, templates/, scripts/ | 0 | 71 files scanned; **0 high**; 1 medium (template pnpm-workspace.yaml has no explicit minimumReleaseAge, see owner question) |
| T053 | 2026-12-08 | WSL | same Semgrep scan on a fresh shell | 0 | 41 files scanned; **0 high**; the same 1 medium |
| T053 | 2026-12-08 | Win | `jscpd --config benchmark/config/jscpd.json` (jscpd 5.4.0 from benchmark/, min 50 tokens) on packages/, templates/, scripts/ | 0 | 54 sources, 0 clones |
| T053 | 2026-12-08 | Win | same jscpd on a fresh shell | 0 | 20 sources, 0 clones |
| T037 (1st run) | 2026-12-08 | WSL | `vitest … shell-container` | 1 | 6/7; the port test parsed `{{.Publishers}}` wrongly (a test bug); fixed to parse `{{.Ports}}`, same assertion |
| T050 (1st run) | 2026-12-08 | WSL | `vitest … shell-independent` | 1 | 2/3; the needle "/mnt/c/" matched Windows browser-path lists inside Playwright and Vite, not the toolkit. Needle removed (the toolkit locations stay covered by its root path, "codebase-kit" and "codebasebank"); the search now runs as root so every file is read |
| T057 | 2026-12-08 | WSL | `bash scripts/sync-wsl.sh && pnpm test:e2e` (~/codebase-kit), final template | 0 | **26/26** in 6 files: shell-local 7 (V1, V2, V2b, G2, G3), shell-container 7 (V3, V4; healthy 6.4 s after start, SC-005), shell-ci 4 (V5, V6, preflight), shell-lint 4 (V8), shell-independent 3 (V11), vendor-tamper 1 (ERR_PNPM_TARBALL_INTEGRITY). The shell's Playwright spec checks "API healthy" and the Arabic/RTL switch (V7) inside the local, container and CI runs |
| T048 (final) | 2026-12-08 | Win + WSL | `node scripts/hash-shell.ts` on the final template | 0 / 0 | identical: 47 file hashes plus the --json hash |
| T043 | 2026-12-08 | Win | shell `pnpm test` | 0 | 14 tests (8 English, 6 Arabic and language switch). Note: the i18n code was written with the US1 start page, so these Arabic tests were not seen failing first |
| T057 | 2026-12-08 | WSL | cleanup: compose projects acme-portal, lock-probe, nested-probe removed (containers, volumes, app images); ~/t003-e2e and ~/t003-evidence deleted | 0 | left: ~/codebase-kit (synced copy for the end-to-end tests) and the pinned postgres:17-alpine digest image (shared with spec 002 seeds); other containers untouched |
| Final | 2026-12-08 | Win | `pnpm typecheck`, `pnpm exec vitest run` (toolkit, after replacing import.meta.main with a path check) | 0 / 0 | 117 passed; `codebase new` on a fresh folder: exit 0, 47 files |
| Final | 2026-12-08 | WSL | `pnpm typecheck`, `pnpm test` (~/codebase-kit) | 0 / 0 | 10 files, 117 passed (Linux) |
| Final | 2026-12-08 | WSL | Semgrep, same rules, final toolkit tree and a fresh shell | 0 / 0 | **0 high**; 1 medium each (minimumReleaseAge) |
| Final | 2026-12-08 | Win | jscpd, final toolkit tree and a fresh shell | 0 / 0 | 54 and 20 sources, 0 clones |
| Final | 2026-12-08 | WSL | `ps` and `ss` for leftover dev servers and ports 431xx/55432 | 0 | none |
| Final | 2026-12-08 | Win | `find benchmark specs/002-benchmark-baseline -newer <003 data-model.md>` (excluding node_modules) | 0 | only benchmark/.impeccable/hook.cache.json (an editor-plugin cache, not written by this work) |
