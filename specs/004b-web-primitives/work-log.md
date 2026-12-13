# Work log: 004b Web Primitives

## Resume note

- **State (2026-12-09)**: Implementation done: 52 of 53 tasks. Open: OWNER task T053 (hours,
  compare with size M). An independent review (69
  agents) found 55 confirmed defects; all are fixed or recorded, and a second pass (8 agents)
  confirmed the fixes, after three more fixes for regressions it found. Evidence rows 1–21.
- **How to resume**: run `/speckit-implement` for 004b (`.specify/feature.json` must point at
  `specs/004b-web-primitives`) and continue at the first unticked task in `tasks.md`. A task is
  ticked only after its check passed. Evidence rows are in `evidence.md`.
- **Environments**: as in 003 and 004. Unit, component and misuse tests run on Windows; the
  end-to-end steps run in WSL in the synced copy `~/codebase-kit` (`bash scripts/sync-wsl.sh`).
- **Leave alone**: the owner's other local containers, spec 002 files, `~/t031`,
  `~/bench-kit*`.

## Decisions

| Date | Decision | By |
| --- | --- | --- |
| 2026-12-08 | Q1 = A (example pages in the toolkit fixture only), Q2 = A (explicit form fields) | Owner |
| 2026-12-08 | Analysis findings C1, I1, I2, I3, U1, U2, G1–G5 applied to the documents | Owner approved, agent applied |
| 2026-12-08 | T034 size checkpoint: continue, no cut | Owner |
| 2026-12-08 | Review fixes changed documented behaviour: form controls are constrained (not defaulted) by the field's type; blank form fields are left out of the input; form 409/404 refusals show the server's message at form level without a retry (spec FR-008 now says so); fills live in `web/slots.tsx`; duplicate page ids fail at start; the type-level duplicate-path check needs the page list written in place or `as const` | Agent |
| 2026-12-08 | Exception to roadmap FR-007: 004b implementation may start before 004 is Done; 004's owner task T062 stays open (T001) | Owner |

## Timeline

| Date | Event |
| --- | --- |
| 2026-12-08 | Spec, plan, tasks and analysis written; owner answered Q1, Q2 and the gate; implementation started |
| 2026-12-08 | Phases 1–8 built; independent review (55 confirmed findings) and fixes; template version 3 released |
| 2026-12-09 | Verification pass of the fixes; 8 further fixes; final releases and final WSL run |

## Effort log (OWNER, T053)

| Date | Hours | What |
| --- | --- | --- |

## Follow-ups for later specs (T050)

| Spec | Follow-up |
| --- | --- |
| 005 | Location checks for `web/pages/*` and `web/slots.tsx`; the rule 8 design-system lint on pages in the shell (today a toolkit test, `lint.test.ts`); the rule 5 ban on direct request calls in web code. |
| 006 | Navigation between pages and sign-in-aware routes (004b has routes only); the first real pages of reference app #1. |
| 011 | Extension points and fills as graph nodes (`Slot`, `fills`), from `page.slots` and `slot()`. |
| Any | The type-level duplicate-path check needs the page list written in place or `as const`; an ordinary array is checked at start only. |
| 006 | Mark required form fields visibly: the page knows them only by type, not at run time (review finding, low). Real screens will need it; it needs the required keys passed to the runtime (for example from the API description). |
| 005 | A string that looks like a date-time with a time zone is shown as a date even if the field is free text; the pattern cannot see field types. Revisit with typed columns if a real screen needs it. |
