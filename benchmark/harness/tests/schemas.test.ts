import { describe, expect, it } from 'vitest';
import { parseRunId } from '../src/paths.ts';
import { mulberry32, shuffledOrders } from '../src/plan.ts';
import { RunPlan, RunRecord, TaskFrontMatter } from '../src/schemas.ts';
import { parseContract } from '../src/tasks.ts';
import { record } from './helpers.ts';

describe('Phase 4 support (FR-020, FR-021)', () => {
  it('accepts condition codebase and keeps agent version and model for same-version comparison', () => {
    const r = RunRecord.parse(record({ condition: 'codebase', runId: 'codebase-codex-T03-1' }));
    expect(r.agentConfig.version).toBe('1.0.0');
    expect(r.agentConfig.model).toBe('model-a');
    expect(r.observedVersion).toBe('1.0.0');
    expect(RunPlan.shape.condition.parse('codebase')).toBe('codebase');
  });

  it('parses run ids with hyphenated agent names', () => {
    expect(parseRunId('codebase-claude-code-T03-2')).toEqual({ condition: 'codebase', agent: 'claude-code', taskId: 'T03', attempt: 2 });
  });
});

describe('plan ordering (FR-016, FR-017)', () => {
  it('is reproducible from the recorded seed and independent per agent', () => {
    const ids = ['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10'];
    const a = shuffledOrders(ids, 42);
    expect(shuffledOrders(ids, 42)).toEqual(a);
    expect([...a['claude-code']].sort()).toEqual(ids);
    expect(a['claude-code']).not.toEqual(a.codex);
    expect(mulberry32(1)()).toBe(mulberry32(1)());
  });
});

describe('task contracts', () => {
  const contract = (front: string) => `---\n${front}\n---\n## Goal\nDo it.`;

  it('parses front matter and body', () => {
    const { meta, body } = parseContract(
      contract(
        'id: T04\ncategory: add-feature\ntitle: Invite\ndomain: field services\norigin: representative\nstart: S1-backoffice@T04\ntimeBoxMinutes: 180\neffortMix: { generic: 70, partlyReusable: 20, domainSpecific: 10 }\nreference: { seed: S1-backoffice@reference }\nuiVocabulary: { en: ["Invite member"] }',
      ),
      'x',
    );
    expect(meta.id).toBe('T04');
    expect(body).toBe('## Goal\nDo it.');
  });

  it('rejects a wrong time box and a create-app task starting from a seed', () => {
    const base = { id: 'T01', title: 'x', domain: 'retail', origin: 'real' as const, effortMix: { generic: 40, partlyReusable: 30, domainSpecific: 30 }, reference: { seed: 'R@ref' }, uiVocabulary: { en: ['a'] } };
    expect(TaskFrontMatter.safeParse({ ...base, category: 'create-app', start: 'empty', timeBoxMinutes: 120 }).success).toBe(false);
    expect(TaskFrontMatter.safeParse({ ...base, category: 'create-app', start: 'S1@T01', timeBoxMinutes: 480 }).success).toBe(false);
    expect(TaskFrontMatter.safeParse({ ...base, category: 'create-app', start: 'empty', timeBoxMinutes: 480 }).success).toBe(true);
  });
});
