# Contract: Run, Review, and Report Records

Schemas live in `benchmark/harness/src/schemas.ts` (Zod, single source). Shapes below are the
stable contract that spec 014 also relies on. Entity meanings: [data-model.md](../data-model.md).

## Folder per attempt

```text
results/<condition>/
├── plan.json
├── budget.json         # spend cap { usd, history: [{ at, usd, note }] } (bench budget)
├── report.json / report.md
└── <agent>/<taskId>/attempt-<n>/
    ├── run.json            # RunRecord (metrics written only by `bench metrics`)
    ├── events.jsonl        # append-only RunEvent lines
    └── evidence/
        ├── transcript.raw.jsonl        # claude-code: stream-json events, redacted
        ├── codex-events.jsonl          # codex: exec --json events, redacted
        ├── codex-sessions/*.jsonl      # codex: session rollouts (full tool inputs), redacted
        ├── transcript.normalized.json  # NormalizedTranscript, written at finalize
        ├── start-lines.json            # meaningful start-state lines (rework)
        ├── prices.json, ignore.json    # copies of the configs used, so metrics need only evidence
        ├── final.diff                  # start → final, unified=0
        ├── final.bundle                # git bundle of the final workspace (recheck, FR-023)
        ├── checks/<n>-<step>.log       # every check execution
        ├── jscpd-start.json / jscpd-final.json
        ├── semgrep-start.json / semgrep-final.json
        ├── edits/<nn>.diff             # operator manual edits
        ├── rechecks/<n>/checks/...     # `bench recheck` logs
        ├── review.json
        └── metrics.json                # last `bench metrics` output
```

The workspace itself lives at `/srv/bench-work/<agent>/runs/<runId>/` and is closed to the agent
when the run ends. Run ids: `<condition>-<agent>-<taskId>-<attempt>`.

## RunEvent (one JSON object per line)

```json
{ "at": "2026-10-10T09:15:02.120Z", "type": "check.finished",
  "data": { "index": 1, "passed": false, "results": [{ "step": "acceptance", "passed": false, "log": "checks/1-acceptance.log" }] } }
```

Types: `run.started`, `agent.exited`, `check.started`, `check.finished`, `correction.sent`,
`edit.recorded`, `outage.started`, `outage.ended`, `run.resumed`, `run.flagged`,
`timebox.exceeded`, `run.completed`, `run.restarted`, `run.invalidated`, `run.rechecked`,
`review.started`, `review.finished`.

## NormalizedTranscript (same for both agents)

```json
{ "sessionId": "…",
  "toolCalls": [{ "at": "…", "kind": "write|edit|patch|shell|read|other", "path": "src/…",
                  "inputText": "…", "removedText": "…", "addedText": "…" }],
  "usage": [{ "at": "…", "model": "…", "input": 0, "output": 0, "cacheRead": 0, "cacheWrite": 0 }] }
```

## RunRecord (`run.json`)

```json
{
  "runId": "baseline-codex-T04-1", "condition": "baseline", "agent": "codex", "taskId": "T04",
  "category": "add-feature", "attempt": 1, "timeBoxMinutes": 180,
  "manifestFingerprint": "sha256:…", "agentConfig": { "agent": "codex", "user": "bench-codex", "version": "…", "model": "…" },
  "observedVersion": "codex-cli …", "machine": { "os": "…", "cpu": "…", "cores": 16, "ramGb": 32, "docker": "…" },
  "workspace": "/srv/bench-work/codex/runs/baseline-codex-T04-1",
  "startCommit": "…", "finalCommit": "…",
  "state": "completed", "flags": ["concurrent"],
  "metrics": {
    "timeToWorkingMinutes": 96.4, "agentWrittenShare": 0.91, "firstPassSuccess": false,
    "humanCorrections": 1, "reworkLines": 37, "changedLines": 812,
    "duplicatedBlocksPer1k": 2.5, "securityFindingsPer1k": { "high": 0, "medium": 1.2 },
    "reviewMinutes": 14, "reviewIssues": { "correctness": 1, "security": 0 },
    "cost": { "tokens": { "input": 0, "output": 0, "cacheRead": 0, "cacheWrite": 0 }, "usd": 3.12 }
  },
  "metricsVersion": "1"
}
```

`state` is one of `planned`, `running`, `done-reported`, `checking`, `failed-check`, `completed`,
`timed-out`, `restarted`, `invalid`. `metricsVersion` changes whenever a metric algorithm changes;
reports refuse to mix versions or task-set fingerprints.

## Review issues file (input to `bench review finish --issues`)

```json
[{ "category": "permissions-and-tenancy", "severity": "high", "note": "member can archive" }]
```

Categories: `correctness`, `security`, `permissions-and-tenancy`, `duplication`, `consistency`,
`maintainability`. Severities: `high`, `medium`, `low`.

## Report (`report.json`, rendered to `report.md`)

```json
{
  "condition": "baseline", "generatedAt": "…", "taskSetVersion": "1.0.1",
  "manifestFingerprint": "sha256:…", "metricsVersion": "1",
  "plan": {
    "prngSeed": 123, "order": { "claude-code": ["T07", "…"], "codex": ["T02", "…"] },
    "manifestHistory": [{ "fingerprint": "sha256:…", "version": "1.0.0", "replacedAt": "…", "reason": "T04 AC2 check fixed" }]
  },
  "earlierSetRuns": [
    { "runId": "baseline-claude-code-T07-1", "state": "completed", "ranOn": { "version": "1.0.0", "fingerprint": "sha256:…" }, "recheck": { "index": 1, "passed": true } }
  ],
  "budget": { "usd": 400, "spentUsd": 212.37 },
  "agents": {
    "claude-code": { "versions": { "…": 10 }, "runs": [], "perCategoryMedian": {}, "totals": {} },
    "codex": { "…": "…" }
  },
  "taskSet": { "T01": { "domain": "…", "origin": "real" }, "T04": { "domain": "…", "origin": "representative" } },
  "incidents": [], "limitations": [],
  "gateG0": [{ "criterion": "Task set frozen with 10 tasks (3 create app, 4 add feature, 3 change feature)", "met": true, "evidence": "manifest.json" }]
}
```

The report uses the latest attempt of each planned task.

`plan.manifestHistory` holds the task sets the plan used before (`bench plan --adopt-manifest`
after a check fix, `benchmark/protocol.md` §6), oldest first; it is empty when the plan never
moved. `earlierSetRuns` lists every counted run made on one of those sets, with the version it ran
on and its latest recheck (`bench recheck`), which must have run on the report's task set; such a
run keeps its original outcome and metrics, and a recheck verdict that differs from it is also
listed under `incidents`. The report refuses a run on a replaced set without that recheck, and a
run on a set the plan never used.
