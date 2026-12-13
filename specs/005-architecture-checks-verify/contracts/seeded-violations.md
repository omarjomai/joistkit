# Contract: seeded violations (FR-027, FR-028)

Each case is a permanent end-to-end test of the toolkit. It is planted in a freshly generated app
that has a second module (`tasks`) beside `system`, with every check configured as in template
version 4. In the clean baseline `tasks` imports `system` only through `server/public.ts` and
`web/public.ts`, and every check passes: that proves the allowed path of rule 1.

For each case the owning check is run two ways. Through the app's runner
(`node scripts/checks.mjs <id>`) it must exit non-zero: that is what the app's CI sees. Through
the toolkit's runner module and adapters (the same code `codebase verify` uses, on this one entry)
its findings must name the rule, the file and the line: for the typecheck, lint and
generated-files checks the rule label exists only there. Remove the case: the check must pass both
ways. Seeds whose text would trip a check inside the toolkit (ignore markers, the security
pattern) are built at run time from pieces, never stored as literal text.

| Case | Planted | Owning check | Expected label |
| --- | --- | --- | --- |
| r1-server | `tasks` server code imports `system/server/module.ts` (not `server/public.ts`) | boundaries | rule 1 |
| r1-web | `tasks` web code imports another module's page file (not `web/public.ts`) | boundaries | rule 1 |
| r3-type | an operation without a policy | typecheck-api | rule 3 |
| r3-suppressed | the same behind a type-suppression comment, and behind a cast (two plants) | app-loads | rule 3 |
| r5-stale | an operation changed without regenerating the client (finding at the generated client, line 1) | generated-current | rule 5 |
| r5-request | a direct request call in web source | lint | rule 5 |
| r5-client | a second client built by hand in web source | lint | rule 5 |
| r5-route | a route added in the server entry, and a controller in a module | lint | rule 5 |
| r5-page-type | an API type declared in a page file | lint | rule 5 |
| r5-server-import | web code (a test too) imports server source | boundaries | rule 5 |
| r6-client-value | a web module imports a value from the generated client, and a request library from the config's list (two plants; a type-only import from the client passes) | boundaries | rule 6 |
| r6-page-content | a page file holding code of its own | lint | rule 6 |
| r7-http | module server code imports the HTTP framework | boundaries (and lint: rule 5) | rule 7 |
| r7-ui | module server code imports a UI library | boundaries | rule 7 |
| r8-hex, r8-arbitrary, r8-physical | one per existing design-system lint pattern, in a page | lint | rule 8 |
| r8-and-r5-same-line | one line that breaks rule 8 and rule 5: both must be reported | lint | rule 8 and rule 5 |
| r9-copy | a block of at least 6 lines and 50 tokens copied into a second file | duplication | rule 9 |
| r10-high | a high-severity pattern from the pinned rule set, in app source and in a test | security | rule 10 |
| s-lint | a lint disable comment | lint | silencing |
| s-dup | a duplication-ignore marker around a copied block | silencing | silencing |
| s-scan | a security-scan ignore comment | silencing | silencing |
| s-ignore-file | a scan-ignore file in a subfolder | silencing | silencing |
| r10-nested-vendor | a high-severity pattern in a module folder named `vendor` (review, 2026-12-10) | security | 10 |
| r9-nested-generated | a copied block in a module folder named `generated` (review, 2026-12-10) | duplication | 9 |
| s-dup-nested-vendor | a duplication marker in a module folder named `vendor` (review, 2026-12-10) | silencing | silencing |
| s-lint-config | a lint config file in a subfolder (review, 2026-12-10) | silencing | silencing |
| t-locations | a failing test in a module's `tests/` folder or beside source (review, 2026-12-10) | unit-tests | tests |

## Whole-run cases

- **CI per step**: for each of the 8 check steps that own a rule (typecheck-api, app-loads,
  generated-current, lint, boundaries, duplication, security, and silencing, which owns the
  silencing label and no rule number), one seeded case makes
  `bash scripts/ci.sh` fail at that step, with the steps before it passed and the cleanup step run.
- **Verify, several at once**: one `codebase verify` run with three seeded cases from different
  checks reports all three, each with rule, file and line, and exits 5.
- **Verify, clean**: a clean app passes with exit 0; the rules table matches
  `contracts/evidence-report.md`; a second run gives an identical report outside the run section.
- **CI equals verify**: `node scripts/checks.mjs --list` and the `command` fields of the verify
  report are the same commands in the same order, apart from verify's report arguments.
- **Could not run**: with the security scanner hidden from the path, verify reports the security
  check as "could not run" naming the tool, runs every other check, and exits 5.
- **Developer stack untouched**: with the app started by the developer's own compose project (the
  test gives it a port of its own through `APP_PORT`, as the other end-to-end files do; a
  developer's default is 3000), a CI run and a verify run each pass on their own port (3100) and
  leave those containers and their volume in place.
- **Port taken**: with port 3100 held by another process, CI fails at the `up` step, the output
  names the port, and the cleanup step still runs.
