// `bench report`: per-agent baseline report and G0 checklist (FR-022). Agents are never pooled.
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BenchError, EXIT, nowIso, readJson, writeJson } from './io.ts';
import { round } from './metrics/quality.ts';
import { readEvents } from './events.ts';
import { resultsDir, runDir, taskResultsDir } from './paths.ts';
import { readPlan } from './plan.ts';
import { AGENTS, RunRecord, TaskSetManifest, type Agent, type Category, type Condition, type MetricValues, type RunEvent, type RunPlan } from './schemas.ts';
import { BENCH_ROOT } from './paths.ts';
import { loadBenchmarkTasks } from './tasks.ts';
import { readBudget, spentUsd } from './budget.ts';

export const LIMITATIONS = [
  'One run per task per agent: run-to-run variation is not measured; per-task values are single observations.',
  'Rework is measured within each run (lines written then removed before completion), not over 3 weeks.',
  'Agents ran headless (non-interactive) in isolated configuration homes, not in the operator\'s daily setup.',
  'Agents ran as separate Linux users that could not read the kit or other runs; they had Docker access, which is root-equivalent, so isolation prevents accidental reads, not a deliberate escape.',
  'Lines written by agents through shell commands other than heredocs may be counted as generated.',
  'Cost is API-equivalent spend from recorded token usage and the frozen price table.',
];

const SUMMARY_METRICS = [
  'timeToWorkingMinutes',
  'agentWrittenShare',
  'humanCorrections',
  'reworkLines',
  'duplicatedBlocksPer1k',
  'securityHighPer1k',
  'securityMediumPer1k',
  'reviewMinutes',
  'usd',
] as const;
type SummaryMetric = (typeof SUMMARY_METRICS)[number];

function flat(m: MetricValues): Record<SummaryMetric, number | null> {
  return {
    timeToWorkingMinutes: m.timeToWorkingMinutes,
    agentWrittenShare: m.agentWrittenShare,
    humanCorrections: m.humanCorrections,
    reworkLines: m.reworkLines,
    duplicatedBlocksPer1k: m.duplicatedBlocksPer1k,
    securityHighPer1k: m.securityFindingsPer1k.high,
    securityMediumPer1k: m.securityFindingsPer1k.medium,
    reviewMinutes: m.reviewMinutes,
    usd: m.cost.usd,
  };
}

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return round(s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2);
}

export interface TaskInfo {
  domain: string;
  origin: 'real' | 'representative';
}

export interface GateItem {
  criterion: string;
  met: boolean;
  evidence: string;
}

export interface AgentSection {
  versions: Record<string, number>;
  runs: { runId: string; taskId: string; category: Category; state: string; flags: string[]; observedVersion: string; metrics: MetricValues | null }[];
  perCategoryMedian: Record<string, Record<SummaryMetric | 'firstPassRate', number | null>>;
  totals: {
    runs: number;
    completed: number;
    timedOut: number;
    firstPassRate: number | null;
    timeToWorkingMinutes: number;
    humanCorrections: number;
    reworkLines: number;
    changedLines: number;
    usd: number;
  };
}

/** A `run.rechecked` event: the run's final state re-run against the check set of `manifestFingerprint`. */
export interface RecheckInfo {
  index: number;
  passed: boolean;
  manifestFingerprint: string;
}

/** A run made on a task set the plan replaced (protocol §6), counted with its original outcome. */
export interface EarlierSetRun {
  runId: string;
  state: string;
  ranOn: { version: string; fingerprint: string };
  /** The latest recheck on the report's task set. */
  recheck: { index: number; passed: boolean };
}

export interface Report {
  condition: Condition;
  generatedAt: string;
  taskSetVersion: string;
  manifestFingerprint: string;
  metricsVersion: string | null;
  plan: { prngSeed: number; order: RunPlan['order']; manifestHistory: RunPlan['manifestHistory'] };
  earlierSetRuns: EarlierSetRun[];
  /** Spend cap and API-equivalent spend of all attempts, restarts included (analysis R4). */
  budget: { usd: number | null; spentUsd: number };
  agents: Partial<Record<Agent, AgentSection>>;
  /** Business domain per task (FR-006): the app #2 domain must be chosen outside these. */
  taskSet: Record<string, TaskInfo>;
  incidents: string[];
  limitations: string[];
  gateG0: GateItem[];
}

export interface ReportInput {
  condition: Condition;
  manifest: Pick<TaskSetManifest, 'version' | 'fingerprint'> & { taskCount: number };
  taskSet: Record<string, TaskInfo>;
  plan: RunPlan;
  runs: readonly RunRecord[];
  /** `run.rechecked` events per run id (`rechecksOf`); only needed for runs on an earlier task set. */
  rechecks?: Readonly<Record<string, readonly RecheckInfo[]>>;
  budget?: { usd: number | null; spentUsd: number };
  generatedAt?: string;
}

export function rechecksOf(events: readonly RunEvent[]): RecheckInfo[] {
  return events
    .filter((e) => e.type === 'run.rechecked')
    .map((e) => ({ index: Number(e.data.index), passed: e.data.passed === true, manifestFingerprint: String(e.data.manifestFingerprint ?? '') }));
}

/**
 * A run counts if it was made on the report's task set, or on one the plan replaced (`manifestHistory`)
 * AND its latest recheck ran on the report's set. Everything else is refused.
 */
function earlierSetRuns(input: ReportInput): EarlierSetRun[] {
  const current = input.manifest.fingerprint;
  if (input.plan.manifestFingerprint !== current) {
    throw new BenchError(
      `Plan uses task set ${input.plan.manifestVersion} (${input.plan.manifestFingerprint}), not manifest.json ${input.manifest.version} (${current}); run bench plan --condition ${input.condition} --adopt-manifest --reason <text>`,
      EXIT.failed,
    );
  }
  const replaced = new Map(input.plan.manifestHistory.map((h) => [h.fingerprint, h]));
  const accepted: EarlierSetRun[] = [];
  const foreign: string[] = [];
  const unchecked: string[] = [];
  for (const r of input.runs) {
    if (r.manifestFingerprint === current) continue;
    const earlier = r.manifestFingerprint === null ? undefined : replaced.get(r.manifestFingerprint);
    if (!earlier) {
      foreign.push(r.runId);
      continue;
    }
    const last = input.rechecks?.[r.runId]?.at(-1);
    if (!last || last.manifestFingerprint !== current) {
      unchecked.push(r.runId);
      continue;
    }
    accepted.push({ runId: r.runId, state: r.state, ranOn: { version: earlier.version, fingerprint: earlier.fingerprint }, recheck: { index: last.index, passed: last.passed } });
  }
  if (foreign.length) throw new BenchError(`Runs from another task set: ${foreign.join(', ')}`, EXIT.failed);
  if (unchecked.length) {
    throw new BenchError(`Runs on an earlier task set version, not rechecked on ${input.manifest.version} (run bench recheck <runId>): ${unchecked.join(', ')}`, EXIT.failed);
  }
  return accepted;
}

export function buildReport(input: ReportInput): Report {
  const versions = new Set(input.runs.map((r) => r.metricsVersion).filter((v) => v !== null));
  if (versions.size > 1) throw new BenchError(`Runs use different metricsVersion values: ${[...versions].join(', ')}`, EXIT.failed);
  const earlier = earlierSetRuns(input);

  const agents: Partial<Record<Agent, AgentSection>> = {};
  const incidents: string[] = [];
  for (const e of earlier) {
    // The original outcome is kept; a different verdict from the corrected checks is worth a look.
    if ((e.state === 'completed') !== e.recheck.passed) {
      incidents.push(`${e.runId}: ${e.state} on task set ${e.ranOn.version}, recheck ${e.recheck.index} on ${input.manifest.version} ${e.recheck.passed ? 'passed' : 'failed'}`);
    }
  }
  const gate: GateItem[] = [
    {
      criterion: 'Task set frozen with 10 tasks (3 create app, 4 add feature, 3 change feature)',
      met: input.manifest.taskCount === 10,
      evidence: 'manifest.json',
    },
  ];

  for (const agent of AGENTS) {
    const planned = input.plan.order[agent] ?? [];
    const runs = input.runs.filter((r) => r.agent === agent).sort((a, b) => planned.indexOf(a.taskId) - planned.indexOf(b.taskId));
    const measured = runs.filter((r): r is RunRecord & { metrics: MetricValues } => r.metrics !== null);

    const perCategoryMedian: AgentSection['perCategoryMedian'] = {};
    for (const category of ['create-app', 'add-feature', 'change-feature'] as const) {
      const inCat = measured.filter((r) => r.category === category);
      const row = {} as Record<SummaryMetric | 'firstPassRate', number | null>;
      for (const key of SUMMARY_METRICS) {
        row[key] = median(inCat.map((r) => flat(r.metrics)[key]).filter((v): v is number => v !== null));
      }
      row.firstPassRate = inCat.length ? round(inCat.filter((r) => r.metrics.firstPassSuccess).length / inCat.length) : null;
      perCategoryMedian[category] = row;
    }

    const sum = (f: (m: MetricValues) => number) => round(measured.reduce((s, r) => s + f(r.metrics), 0));
    const versionCounts: Record<string, number> = {};
    for (const r of runs) versionCounts[r.observedVersion] = (versionCounts[r.observedVersion] ?? 0) + 1;
    const dominant = Math.max(0, ...Object.values(versionCounts));

    agents[agent] = {
      versions: versionCounts,
      runs: runs.map((r) => ({ runId: r.runId, taskId: r.taskId, category: r.category, state: r.state, flags: r.flags, observedVersion: r.observedVersion, metrics: r.metrics })),
      perCategoryMedian,
      totals: {
        runs: runs.length,
        completed: runs.filter((r) => r.state === 'completed').length,
        timedOut: runs.filter((r) => r.state === 'timed-out').length,
        firstPassRate: measured.length ? round(measured.filter((r) => r.metrics.firstPassSuccess).length / measured.length) : null,
        timeToWorkingMinutes: sum((m) => m.timeToWorkingMinutes),
        humanCorrections: sum((m) => m.humanCorrections),
        reworkLines: sum((m) => m.reworkLines),
        changedLines: sum((m) => m.changedLines),
        usd: sum((m) => m.cost.usd),
      },
    };

    for (const r of runs) {
      const notable = r.flags.filter((f) => f !== 'concurrent');
      if (notable.length) incidents.push(`${r.runId}: ${notable.join(', ')}`);
    }
    if (runs.length && dominant < Math.min(8, runs.length)) incidents.push(`${agent}: fewer than 8 runs on one agent version (${JSON.stringify(versionCounts)})`);

    const finished = runs.filter((r) => r.state === 'completed' || r.state === 'timed-out');
    gate.push(
      {
        criterion: `${agent}: all ${planned.length} planned tasks run to completion or time box`,
        met: planned.length === 10 && planned.every((id) => finished.some((r) => r.taskId === id)),
        evidence: `results/${input.condition}/${agent}/`,
      },
      {
        criterion: `${agent}: all 9 metrics recorded for every run, including review`,
        met: finished.length === planned.length && finished.every((r) => r.metrics !== null && r.metrics.reviewMinutes !== null),
        evidence: `results/${input.condition}/${agent}/*/attempt-*/run.json`,
      },
      {
        criterion: `${agent}: at least 8 of 10 runs on one agent version`,
        met: dominant >= 8,
        evidence: `report.json agents.${agent}.versions`,
      },
    );
  }

  return {
    condition: input.condition,
    generatedAt: input.generatedAt ?? nowIso(),
    taskSetVersion: input.manifest.version,
    manifestFingerprint: input.manifest.fingerprint,
    metricsVersion: [...versions][0] ?? null,
    plan: { prngSeed: input.plan.prngSeed, order: input.plan.order, manifestHistory: input.plan.manifestHistory },
    earlierSetRuns: earlier,
    budget: input.budget ?? { usd: null, spentUsd: 0 },
    agents,
    incidents,
    taskSet: input.taskSet,
    limitations: LIMITATIONS,
    gateG0: gate,
  };
}

/** Latest non-restarted attempt of each planned task. */
export function collectRuns(condition: Condition, plan: RunPlan, root = BENCH_ROOT): RunRecord[] {
  const runs: RunRecord[] = [];
  for (const agent of AGENTS) {
    for (const taskId of plan.order[agent] ?? []) {
      const dir = taskResultsDir(condition, agent, taskId, root);
      if (!existsSync(dir)) continue;
      const last = readdirSync(dir)
        .map((d) => Number(/^attempt-(\d+)$/.exec(d)?.[1]))
        .filter((n) => Number.isInteger(n))
        .sort((a, b) => b - a)[0];
      if (last === undefined) continue;
      runs.push(readJson(path.join(runDir({ condition, agent, taskId, attempt: last }, root), 'run.json'), RunRecord));
    }
  }
  return runs;
}

export function collectRechecks(runs: readonly RunRecord[], root = BENCH_ROOT): Record<string, RecheckInfo[]> {
  return Object.fromEntries(runs.map((r) => [r.runId, rechecksOf(readEvents(runDir({ condition: r.condition, agent: r.agent, taskId: r.taskId, attempt: r.attempt }, root)))]));
}

const fmt = (v: number | null | undefined): string => (v === null || v === undefined ? '—' : String(v));

export function renderMarkdown(r: Report): string {
  const out: string[] = [
    `# Benchmark report: ${r.condition}`,
    '',
    `Task set ${r.taskSetVersion} (${r.manifestFingerprint}) · metrics v${r.metricsVersion ?? '—'} · generated ${r.generatedAt}`,
    '',
    `Plan seed ${r.plan.prngSeed}. Agents are reported separately and never pooled.`,
    '',
    `Spend: $${r.budget.spentUsd} of a $${r.budget.usd ?? '—'} budget (API-equivalent, all attempts including restarts).`,
    '',
    '## Gate G0',
    '',
    '| Criterion | Met | Evidence |',
    '| --- | --- | --- |',
    ...r.gateG0.map((g) => `| ${g.criterion} | ${g.met ? 'yes' : 'no'} | ${g.evidence} |`),
  ];
  for (const [agent, s] of Object.entries(r.agents)) {
    if (!s) continue;
    out.push(
      '',
      `## ${agent}`,
      '',
      `Versions: ${Object.entries(s.versions).map(([v, n]) => `${v} × ${n}`).join(', ') || '—'}`,
      '',
      '| Task | Category | State | Time (min) | Agent share | First pass | Corrections | Rework | Changed | Dup/1k | Sec high/1k | Sec med/1k | Review (min) | Cost (USD) | Flags |',
      '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
      ...s.runs.map((run) => {
        const m = run.metrics;
        return `| ${run.taskId} | ${run.category} | ${run.state} | ${fmt(m?.timeToWorkingMinutes)} | ${fmt(m?.agentWrittenShare)} | ${m ? (m.firstPassSuccess ? 'yes' : 'no') : '—'} | ${fmt(m?.humanCorrections)} | ${fmt(m?.reworkLines)} | ${fmt(m?.changedLines)} | ${fmt(m?.duplicatedBlocksPer1k)} | ${fmt(m?.securityFindingsPer1k.high)} | ${fmt(m?.securityFindingsPer1k.medium)} | ${fmt(m?.reviewMinutes)} | ${fmt(m?.cost.usd)} | ${run.flags.join(', ')} |`;
      }),
      '',
      '**Per-category medians**',
      '',
      '| Category | Time | Agent share | First-pass rate | Corrections | Rework | Dup/1k | Sec high/1k | Sec med/1k | Review | Cost |',
      '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
      ...Object.entries(s.perCategoryMedian).map(
        ([c, m]) =>
          `| ${c} | ${fmt(m.timeToWorkingMinutes)} | ${fmt(m.agentWrittenShare)} | ${fmt(m.firstPassRate)} | ${fmt(m.humanCorrections)} | ${fmt(m.reworkLines)} | ${fmt(m.duplicatedBlocksPer1k)} | ${fmt(m.securityHighPer1k)} | ${fmt(m.securityMediumPer1k)} | ${fmt(m.reviewMinutes)} | ${fmt(m.usd)} |`,
      ),
      '',
      `**Totals**: ${s.totals.runs} runs, ${s.totals.completed} completed, ${s.totals.timedOut} timed out, first-pass rate ${fmt(s.totals.firstPassRate)}, ${s.totals.timeToWorkingMinutes} min, ${s.totals.humanCorrections} corrections, ${s.totals.reworkLines} rework lines, ${s.totals.changedLines} changed lines, $${s.totals.usd}.`,
    );
  }
  out.push(
    '',
    '## Task set',
    '',
    'Origin per spec 002 FR-002. Roadmap decision D4 must choose the app #2 domain outside these domains (FR-006).',
    '',
    '| Task | Domain | Origin |',
    '| --- | --- | --- |',
    ...Object.entries(r.taskSet).map(([id, t]) => `| ${id} | ${t.domain} | ${t.origin} |`),
  );
  if (r.plan.manifestHistory.length) {
    out.push(
      '',
      '## Earlier task set versions',
      '',
      `The plan moved to task set ${r.taskSetVersion} after a check fix (protocol §6). Runs made on an earlier version keep their original outcome and metrics; each was rechecked on ${r.taskSetVersion}.`,
      '',
      '| Version | Fingerprint | Replaced | Reason |',
      '| --- | --- | --- | --- |',
      ...r.plan.manifestHistory.map((h) => `| ${h.version} | ${h.fingerprint} | ${h.replacedAt} | ${h.reason.replaceAll('|', '\\|')} |`),
      '',
      `| Run | State | Ran on | Recheck on ${r.taskSetVersion} |`,
      '| --- | --- | --- | --- |',
      ...(r.earlierSetRuns.length
        ? r.earlierSetRuns.map((e) => `| ${e.runId} | ${e.state} | ${e.ranOn.version} | ${e.recheck.passed ? 'passed' : 'failed'} (recheck ${e.recheck.index}) |`)
        : [`| none | | | |`]),
    );
  }
  out.push('', '## Incidents', '', ...(r.incidents.length ? r.incidents.map((i) => `- ${i}`) : ['- none']), '', '## Limitations', '', ...r.limitations.map((l) => `- ${l}`), '');
  return out.join('\n');
}

export function writeReport(condition: Condition, root = BENCH_ROOT): Report {
  const manifest = readJson(path.join(root, 'manifest.json'), TaskSetManifest);
  const plan = readPlan(condition, root);
  const runs = collectRuns(condition, plan, root);
  const report = buildReport({
    condition,
    manifest: { version: manifest.version, fingerprint: manifest.fingerprint, taskCount: Object.keys(manifest.validation).length },
    taskSet: Object.fromEntries(loadBenchmarkTasks(root).map((t) => [t.meta.id, { domain: t.meta.domain ?? '', origin: t.meta.origin ?? 'real' }])),
    plan,
    runs,
    rechecks: collectRechecks(runs, root),
    budget: { usd: readBudget(condition, root)?.usd ?? null, spentUsd: spentUsd(condition, root) },
  });
  writeJson(path.join(resultsDir(condition, root), 'report.json'), report);
  writeFileSync(path.join(resultsDir(condition, root), 'report.md'), renderMarkdown(report));
  return report;
}
