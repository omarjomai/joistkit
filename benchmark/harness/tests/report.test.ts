import { describe, expect, it } from 'vitest';
import { buildReport, median, rechecksOf, renderMarkdown, type RecheckInfo } from '../src/report.ts';
import type { RunPlan, RunRecord } from '../src/schemas.ts';
import { ev, metrics, record } from './helpers.ts';

const IDS = ['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10'];
const CAT = (id: string) => (['T01', 'T02', 'T03'].includes(id) ? 'create-app' : ['T08', 'T09', 'T10'].includes(id) ? 'change-feature' : 'add-feature') as RunRecord['category'];

const plan: RunPlan = {
  condition: 'baseline',
  prngSeed: 7,
  createdAt: 'x',
  manifestFingerprint: 'sha256:fp',
  manifestVersion: '1.0.0',
  manifestHistory: [],
  machine: { os: 'Linux', cpu: 'x', cores: 8, ramGb: 32, docker: '29' },
  order: { 'claude-code': IDS, codex: [...IDS].reverse() },
};

function runs(agent: RunRecord['agent'], minutes: number): RunRecord[] {
  return IDS.map((id) =>
    record({
      runId: `baseline-${agent}-${id}-1`,
      agent,
      taskId: id,
      category: CAT(id),
      metrics: metrics({ timeToWorkingMinutes: minutes }),
    }),
  );
}

const input = (all: RunRecord[]) => ({
  condition: 'baseline' as const,
  manifest: { version: '1.0.0', fingerprint: 'sha256:fp', taskCount: 10 },
  taskSet: Object.fromEntries(IDS.map((id) => [id, { domain: `domain ${id}`, origin: id <= 'T03' ? ('real' as const) : ('representative' as const) }])),
  plan,
  runs: all,
  generatedAt: 'now',
});

describe('baseline report (FR-022)', () => {
  it('reports each agent separately and meets G0 when all runs are measured and reviewed', () => {
    const r = buildReport(input([...runs('claude-code', 60), ...runs('codex', 100)]));
    expect(r.agents['claude-code']?.perCategoryMedian['create-app']?.timeToWorkingMinutes).toBe(60);
    expect(r.agents.codex?.perCategoryMedian['create-app']?.timeToWorkingMinutes).toBe(100);
    expect(r.agents['claude-code']?.totals.timeToWorkingMinutes).toBe(600);
    expect(r.gateG0.every((g) => g.met)).toBe(true);
    expect(renderMarkdown(r)).toContain('## codex');
    expect(renderMarkdown(r)).toContain('| T03 | domain T03 | real |');
    expect(renderMarkdown(r)).toContain('| T04 | domain T04 | representative |');
  });

  it('includes timed-out runs at their time-box value', () => {
    const all = runs('claude-code', 60);
    all[0] = { ...all[0]!, state: 'timed-out', metrics: metrics({ timeToWorkingMinutes: 480, firstPassSuccess: false }) };
    const r = buildReport(input([...all, ...runs('codex', 60)]));
    expect(r.agents['claude-code']?.totals).toMatchObject({ timedOut: 1, timeToWorkingMinutes: 1020 });
  });

  it('refuses mixed metric versions and foreign task sets', () => {
    const mixed = [...runs('claude-code', 60), { ...runs('codex', 60)[0]!, metricsVersion: '2' }];
    expect(() => buildReport(input(mixed))).toThrow(/metricsVersion/);
    const foreign = [{ ...runs('codex', 60)[0]!, manifestFingerprint: 'sha256:other' }];
    expect(() => buildReport(input(foreign))).toThrow(/another task set/);
  });

  it('fails G0 and records an incident when an agent ran on several versions', () => {
    const codex = runs('codex', 60).map((r, i) => ({ ...r, observedVersion: i < 5 ? '1.0.0' : '1.1.0' }));
    const r = buildReport(input([...runs('claude-code', 60), ...codex]));
    expect(r.gateG0.find((g) => g.criterion.startsWith('codex: at least 8'))?.met).toBe(false);
    expect(r.incidents.join()).toMatch(/codex: fewer than 8 runs/);
  });

  it('computes medians', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe('runs made on a task set the plan replaced (protocol §6)', () => {
  const v100 = { fingerprint: 'sha256:v100', version: '1.0.0', replacedAt: '2026-12-09T10:00:00.000Z', reason: 'T04 AC2 check fixed' };
  const v101 = { fingerprint: 'sha256:v101', version: '1.0.1', replacedAt: '2026-12-10T10:00:00.000Z', reason: 'T09 AC3 check fixed' };
  const RUN = 'baseline-claude-code-T01-1';
  const recheck = (manifestFingerprint: string, passed = true, index = 1): RecheckInfo => ({ index, passed, manifestFingerprint });

  /** Current set sha256:fp (1.0.2); the plan replaced 1.0.0 and 1.0.1; RUN was made on `ranOn`. */
  function adopted(rechecks: Record<string, RecheckInfo[]>, ranOn = v100.fingerprint, over: Partial<RunRecord> = {}) {
    const all = [...runs('claude-code', 60), ...runs('codex', 60)];
    all[0] = { ...all[0]!, manifestFingerprint: ranOn, ...over };
    return {
      ...input(all),
      manifest: { version: '1.0.2', fingerprint: 'sha256:fp', taskCount: 10 },
      plan: { ...plan, manifestVersion: '1.0.2', manifestHistory: [v100, v101] },
      rechecks,
    };
  }

  it('counts a rechecked run with its original outcome and lists the version it ran on', () => {
    const r = buildReport(adopted({ [RUN]: [recheck('sha256:v101', false, 1), recheck('sha256:fp', true, 2)] }));
    expect(r.earlierSetRuns).toEqual([{ runId: RUN, state: 'completed', ranOn: { version: '1.0.0', fingerprint: 'sha256:v100' }, recheck: { index: 2, passed: true } }]);
    expect(r.agents['claude-code']?.totals).toMatchObject({ runs: 10, completed: 10, timeToWorkingMinutes: 600 });
    expect(r.plan.manifestHistory).toEqual([v100, v101]);
    expect(r.incidents).toEqual([]);
    const md = renderMarkdown(r);
    expect(md).toContain('## Earlier task set versions');
    expect(md).toContain('| 1.0.0 | sha256:v100 | 2026-12-09T10:00:00.000Z | T04 AC2 check fixed |');
    expect(md).toContain(`| ${RUN} | completed | 1.0.0 | passed (recheck 2) |`);
  });

  it('records an incident when the recheck disagrees with the original outcome', () => {
    const failed = buildReport(adopted({ [RUN]: [recheck('sha256:fp', false)] }));
    expect(failed.earlierSetRuns[0]?.recheck.passed).toBe(false);
    expect(failed.incidents).toContain(`${RUN}: completed on task set 1.0.0, recheck 1 on 1.0.2 failed`);
    const timedOut = buildReport(adopted({ [RUN]: [recheck('sha256:fp', true)] }, 'sha256:v101', { state: 'timed-out' }));
    expect(timedOut.earlierSetRuns[0]?.ranOn.version).toBe('1.0.1');
    expect(timedOut.incidents).toContain(`${RUN}: timed-out on task set 1.0.1, recheck 1 on 1.0.2 passed`);
  });

  it('refuses a run on a replaced set until its latest recheck ran on the current set', () => {
    expect(() => buildReport(adopted({}))).toThrow(`not rechecked on 1.0.2 (run bench recheck <runId>): ${RUN}`);
    expect(() => buildReport(adopted({ [RUN]: [recheck('sha256:v100')] }))).toThrow(/not rechecked on 1\.0\.2/);
    // A recheck on an intermediate set does not count.
    expect(() => buildReport(adopted({ [RUN]: [recheck('sha256:v101')] }))).toThrow(/not rechecked on 1\.0\.2/);
  });

  it('refuses a run on a set the plan never used, even when rechecked', () => {
    expect(() => buildReport(adopted({ [RUN]: [recheck('sha256:fp')] }, 'sha256:never-planned'))).toThrow(/another task set: baseline-claude-code-T01-1/);
  });

  it('refuses a plan that was not moved to the current set', () => {
    const stale = { ...input([...runs('claude-code', 60)]), manifest: { version: '1.0.1', fingerprint: 'sha256:new', taskCount: 10 } };
    expect(() => buildReport(stale)).toThrow(/Plan uses task set 1\.0\.0 \(sha256:fp\), not manifest\.json 1\.0\.1 .*--adopt-manifest/);
  });

  it('reads rechecks from the event log', () => {
    const events = [ev(0, 'run.completed'), ev(9, 'run.rechecked', { index: 1, passed: false, results: [], manifestFingerprint: 'sha256:fp' }), ev(20, 'review.started')];
    expect(rechecksOf(events)).toEqual([{ index: 1, passed: false, manifestFingerprint: 'sha256:fp' }]);
  });
});
