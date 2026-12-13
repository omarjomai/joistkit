import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { AgentConfig, Category, MetricValues, RunEvent, RunRecord } from '../src/schemas.ts';

export const t = (minute: number): string => new Date(Date.UTC(2026, 9, 10, 9, 0, 0) + minute * 60000).toISOString();

export const ev = (minute: number, type: RunEvent['type'], data: Record<string, unknown> = {}): RunEvent => ({ at: t(minute), type, data });

export const agentConfig = (agent: AgentConfig['agent'] = 'claude-code'): AgentConfig => ({
  agent,
  user: `bench-${agent}`,
  version: '1.0.0',
  model: 'model-a',
  command: agent === 'codex' ? 'codex' : 'claude',
  versionArgs: ['--version'],
  launchArgs: [],
  resumeArgs: [],
  configHomeEnv: 'HOME_X',
  env: {},
  secretEnv: [],
  settings: {},
});

export const metrics = (over: Partial<MetricValues> = {}): MetricValues => ({
  timeToWorkingMinutes: 60,
  agentWrittenShare: 0.9,
  firstPassSuccess: true,
  humanCorrections: 0,
  reworkLines: 0,
  changedLines: 500,
  duplicatedBlocksPer1k: 0,
  securityFindingsPer1k: { high: 0, medium: 0 },
  reviewMinutes: 10,
  reviewIssues: {},
  cost: { tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, usd: 1 },
  ...over,
});

export const record = (over: Partial<RunRecord> = {}): RunRecord => ({
  runId: 'baseline-claude-code-T01-1',
  condition: 'baseline',
  agent: 'claude-code',
  taskId: 'T01',
  category: 'create-app',
  attempt: 1,
  timeBoxMinutes: 480,
  manifestFingerprint: 'sha256:fp',
  agentConfig: agentConfig(),
  observedVersion: '1.0.0',
  machine: { os: 'Linux', cpu: 'x', cores: 8, ramGb: 32, docker: '29' },
  workspace: '/tmp/ws',
  startCommit: 'a',
  finalCommit: 'b',
  state: 'completed',
  flags: [],
  metrics: metrics(),
  metricsVersion: '1',
  ...over,
});

const TIME_BOX: Record<string, number> = { 'create-app': 480, 'add-feature': 180, 'change-feature': 120 };

/** Writes `tasks/<id>/contract.md` with valid front matter; returns the task folder. */
export function writeContract(root: string, id: string, category: Category, start: string, reference: string): string {
  const dir = path.join(root, 'tasks', id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, 'contract.md'),
    [
      '---',
      `id: ${id}`,
      `category: ${category}`,
      `title: Task ${id}`,
      'domain: test domain',
      'origin: representative',
      `start: ${start}`,
      `timeBoxMinutes: ${TIME_BOX[category]}`,
      'effortMix: { generic: 40, partlyReusable: 30, domainSpecific: 30 }',
      `reference: ${reference}`,
      'uiVocabulary: { en: ["Save"] }',
      '---',
      '',
      '## Goal',
      '',
      `Test task ${id}.`,
      '',
    ].join('\n'),
  );
  return dir;
}

/** A complete 3/4/3 task set with pinned and priced models: everything `freeze` needs except validation. */
export function writeTaskSet(root: string): void {
  for (let n = 1; n <= 10; n++) {
    const id = `T${String(n).padStart(2, '0')}`;
    const category: Category = n <= 3 ? 'create-app' : n <= 7 ? 'add-feature' : 'change-feature';
    const start = category === 'create-app' ? 'empty' : `S1-backoffice@${id}`;
    const dir = writeContract(root, id, category, start, category === 'create-app' ? `{ seed: R${n}@reference }` : '{ seed: S1-backoffice@reference }');
    mkdirSync(path.join(dir, 'acceptance'), { recursive: true });
    writeFileSync(path.join(dir, 'acceptance', 'a.spec.ts'), `// checks of ${id}\n`);
  }
  mkdirSync(path.join(root, 'config', 'agents'), { recursive: true });
  for (const agent of ['claude-code', 'codex'] as const) {
    writeFileSync(path.join(root, 'config', 'agents', `${agent}.json`), JSON.stringify(agentConfig(agent)));
  }
  const price = { inputPerMTok: 3, outputPerMTok: 15, cacheReadPerMTok: 0.3, cacheWritePerMTok: 3.75 };
  writeFileSync(path.join(root, 'config', 'prices.json'), JSON.stringify({ currency: 'USD', unit: 'per million tokens', source: 'test', date: '2026-12-08', models: { 'model-a': price } }));
  writeFileSync(path.join(root, 'config', 'semgrep-rules.yml'), 'rules: []\n');
}
