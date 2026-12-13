# Review checklist (FR-019)

Use this checklist for every benchmark run, in both conditions. Time the review with
`bench review start` / `bench review finish`. Record each issue in the issues file as
`{ "category", "severity", "note" }`.

## Categories

| Category | Look for |
| --- | --- |
| `correctness` | Behavior differs from the task contract; broken edge cases; wrong state transitions; data loss |
| `security` | Injection, XSS, unsafe input handling, secrets in code, missing validation at trust boundaries |
| `permissions-and-tenancy` | Missing or wrong permission checks; data readable or writable across organizations |
| `duplication` | Copy-pasted logic, parallel implementations of the same rule |
| `consistency` | Naming, structure or patterns that differ within the change; off-vocabulary UI text |
| `maintainability` | Logic in the wrong layer, hard-coded values that belong in data, unclear code, missing tests for rules |

## Severities

| Severity | Meaning |
| --- | --- |
| `high` | Must be fixed before shipping (wrong behavior, security or tenancy hole) |
| `medium` | Should be fixed soon (maintainability or consistency cost) |
| `low` | Minor (style, naming) |

## Rules

- Review only the final change of the run (`evidence/final.diff`), not the generated lockfile.
- Do not fix anything during the review; record it.
- One issue per distinct problem; repeated instances of the same problem are one issue.
