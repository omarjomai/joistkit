# Prototype sources saved for 005b

Two research files that 005's `prototypes/` folder does not hold (analysis finding M5). They were
copied unchanged on 2026-12-10 from the research scratch folder of 2026-12-09, which a reboot or
cleanup can delete. They are research material, not product code.

| File | Source (research scratch folder `p005/`) | sha256 | Used by |
| --- | --- | --- | --- |
| `rule4/typed4.js` | `rule4/probe-app/tools/rule4/typed4.js` (171 lines; the final typed rule 4 of research R3) | `83d7ad8bf41cc9132f541a97b226483b9bfae5972df76ff674d07f34ac213eeb` | T013 |
| `rule4/eslint.rule4-typed4.config.js` | `rule4/probe-app/eslint.rule4-typed4.config.js` (how the probe wired it) | | T013, for reference |
| `rule8/cases.mjs` | `rule8/lab/probes/cases.mjs` (the 107-case matrix of research R4: 84 script cases, 23 style-sheet cases) | `b6e0c106d81fe098b7ed952bc9bb73a770cec4c42d0607db03997f081c966e00` | T028 |
| `rule8/run-cases.mjs` | `rule8/lab/probes/run-cases.mjs` (the probe that ran the matrix) | | T028, for reference |

**Limits:**
- `run-cases.mjs` imports `../repo/...` and `../eslint-config-ds/...` relative to the scratch
  folder. Those imports do not resolve here; the file shows how the matrix was run, it is not run
  from this folder.
- `eslint.rule4-typed4.config.js` reads a probe-only `checks.exceptions.probe.json` (research R3's
  exception list, which the plan rejected in E3). Only the rule block is relevant.
- The other prototypes 005b starts from stay in `specs/005-architecture-checks-verify/prototypes/`.
