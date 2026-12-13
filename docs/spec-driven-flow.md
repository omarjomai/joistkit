# The spec-driven flow

Every feature of Joistkit is built from a written spec, using
[GitHub Spec Kit](https://github.com/github/spec-kit). The Spec Kit commands are in `.specify/`
(scripts and templates) and, as agent skills, in `.claude/skills/` and `.agents/skills/`.

## The steps

| Step | Command | Writes | What it is for |
| --- | --- | --- | --- |
| 1 | `/speckit-specify <description>` | `specs/NNN-name/spec.md` | what to build and why: user stories, requirements, success criteria |
| 2 | `/speckit-clarify` (optional) | updates `spec.md` | answers the open questions, one at a time |
| 3 | `/speckit-plan` | `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` | how to build it, checked against the constitution |
| 4 | `/speckit-tasks` | `tasks.md` | ordered tasks, tests first, with file paths |
| 5 | `/speckit-analyze` | a report (read-only) | finds gaps and contradictions between the spec, the plan and the tasks |
| 6 | `/speckit-implement` | code, tests, ticked tasks | builds the tasks in order |

`/speckit-checklist` writes quality checklists for a spec. The project's principles are in
`.specify/memory/constitution.md`; a plan that breaks one must say so and why.

## How work is recorded

Each spec folder that is being built also gets:

- `work-log.md`: decisions, owner answers, a resume note, and a dated log.
- `evidence.md`: every check that was run, with its command, result and date.

A task is ticked only after its own check passed. Tests are never weakened to make them pass.

## The roadmap

`specs/001-v1-roadmap/spec.md` lists the v1 specs, their order, their size and their status. Start
there to see what is built and what comes next.

## Using it yourself

1. Pick or propose a feature (open an issue first).
2. Run the steps above with your coding agent, in order.
3. Open a pull request with the spec folder and the code together.

[CONTRIBUTING.md](../CONTRIBUTING.md) has the details.
