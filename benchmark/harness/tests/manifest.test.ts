import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkSetRules, fingerprintOf, freeze, hashFiles, verifySet } from '../src/manifest.ts';
import type { Category, TaskValidation } from '../src/schemas.ts';
import type { Task } from '../src/tasks.ts';
import { writeTaskSet } from './helpers.ts';

const BOX: Record<string, number> = { 'create-app': 480, 'add-feature': 180, 'change-feature': 120 };

function task(n: number, category: Category, mix = { generic: 40, partlyReusable: 30, domainSpecific: 30 }): Task {
  const id = `T${String(n).padStart(2, '0')}`;
  return {
    dir: id,
    body: '',
    meta: {
      id,
      category,
      title: id,
      domain: 'logistics',
      origin: 'real',
      start: category === 'create-app' ? 'empty' : 'S1@x',
      timeBoxMinutes: BOX[category]!,
      effortMix: mix,
      reference: { seed: 'S1@reference' },
      uiVocabulary: { en: ['A'] },
    },
  };
}

const valid = (): Task[] => [
  ...[1, 2, 3].map((n) => task(n, 'create-app')),
  ...[4, 5, 6, 7].map((n) => task(n, 'add-feature')),
  ...[8, 9, 10].map((n) => task(n, 'change-feature')),
];

describe('set rules (FR-001, FR-005)', () => {
  it('accepts a 3/4/3 set on the 40/30/30 mix', () => {
    expect(checkSetRules(valid())).toEqual([]);
  });

  it('rejects a 4/3/3 split', () => {
    const tasks = valid();
    tasks[3] = task(4, 'create-app');
    expect(checkSetRules(tasks).join()).toMatch(/create-app: 4 tasks, expected 3/);
  });

  it('rejects a mix more than 10 points away from 40/30/30', () => {
    const tasks = valid().map((t) => task(Number(t.meta.id.slice(1)), t.meta.category, { generic: 80, partlyReusable: 10, domainSpecific: 10 }));
    expect(checkSetRules(tasks).join()).toMatch(/generic is 80\.0%/);
  });
});

describe('fingerprints (FR-009)', () => {
  function frozenRoot(): string {
    const root = mkdtempSync(path.join(os.tmpdir(), 'bench-set-'));
    mkdirSync(path.join(root, 'tasks', 'T01', 'acceptance'), { recursive: true });
    mkdirSync(path.join(root, 'tasks', 'SMOKE'), { recursive: true });
    mkdirSync(path.join(root, 'seeds'), { recursive: true });
    mkdirSync(path.join(root, 'config'), { recursive: true });
    writeFileSync(path.join(root, 'tasks', 'T01', 'contract.md'), 'contract');
    writeFileSync(path.join(root, 'tasks', 'T01', 'acceptance', 'a.spec.ts'), 'check');
    writeFileSync(path.join(root, 'tasks', 'SMOKE', 'contract.md'), 'smoke');
    writeFileSync(path.join(root, 'seeds', 'S1.bundle'), 'seed');
    writeFileSync(path.join(root, 'config', 'jscpd.json'), '{}');
    const files = hashFiles(root);
    writeFileSync(path.join(root, 'manifest.json'), JSON.stringify({ version: '1.0.0', frozenAt: 'x', files, fingerprint: fingerprintOf(files), validation: {} }));
    return root;
  }

  it('matches when nothing changed and ignores SMOKE', () => {
    const root = frozenRoot();
    writeFileSync(path.join(root, 'tasks', 'SMOKE', 'contract.md'), 'smoke edited');
    expect(verifySet(root)).toMatchObject({ ok: true, mismatches: [] });
  });

  it.each([
    ['contract', 'tasks/T01/contract.md'],
    ['check', 'tasks/T01/acceptance/a.spec.ts'],
    ['seed', 'seeds/S1.bundle'],
    ['config', 'config/jscpd.json'],
  ])('detects a one-byte change in a %s', (_, file) => {
    const root = frozenRoot();
    writeFileSync(path.join(root, file), 'changed!');
    expect(verifySet(root).mismatches).toEqual([`changed ${file}`]);
  });

  it('detects added files', () => {
    const root = frozenRoot();
    cpSync(path.join(root, 'tasks', 'T01'), path.join(root, 'tasks', 'T02'), { recursive: true });
    expect(verifySet(root).ok).toBe(false);
  });
});

describe('freeze (FR-009, research R7, R8)', () => {
  const passed = (fingerprint: string, over: Partial<TaskValidation> = {}): TaskValidation => ({
    failsOnStart: true,
    passesOnReference: true,
    seedPasses: true,
    beforePasses: true,
    acceptanceSeconds: 120,
    filesFingerprint: fingerprint,
    at: '2026-12-08T10:00:00.000Z',
    ...over,
  });

  const roots: string[] = [];
  afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  function taskSet(validation?: (fingerprint: string) => Record<string, unknown>): string {
    const root = mkdtempSync(path.join(os.tmpdir(), 'bench-freeze-'));
    roots.push(root);
    writeTaskSet(root);
    if (validation) writeFileSync(path.join(root, 'validation.json'), JSON.stringify(validation(fingerprintOf(hashFiles(root)))));
    return root;
  }

  const allTasks = (v: (id: string) => unknown) => Object.fromEntries(Array.from({ length: 10 }, (_, i) => `T${String(i + 1).padStart(2, '0')}`).map((id) => [id, v(id)]));

  it('freezes a validated 3/4/3 set and records each validation', () => {
    const root = taskSet((fp) => allTasks(() => passed(fp)));
    const manifest = freeze('major', root);
    expect(manifest.version).toBe('1.0.0');
    expect(manifest.fingerprint).toBe(fingerprintOf(hashFiles(root)));
    expect(Object.keys(manifest.validation)).toHaveLength(10);
    expect(verifySet(root).ok).toBe(true);
  });

  it('refuses a set that was never validated', () => {
    const root = taskSet();
    expect(() => freeze('major', root)).toThrow(/T01 not validated or failed validation[\s\S]*T10 not validated/);
    expect(existsSync(path.join(root, 'manifest.json'))).toBe(false);
  });

  it.each([
    ['failed on the start state check', { failsOnStart: false }],
    ['failed on the reference', { passesOnReference: false }],
    ['failed its seed suite', { seedPasses: false }],
    ['failed its before step', { beforePasses: false }],
  ])('refuses a task that %s', (_, over) => {
    const root = taskSet((fp) => allTasks((id) => (id === 'T09' ? passed(fp, over) : passed(fp))));
    expect(() => freeze('major', root)).toThrow(/T09 not validated or failed validation/);
  });

  it('refuses a validation recorded before the before step existed', () => {
    const root = taskSet((fp) => allTasks((id) => {
      const v: Partial<TaskValidation> = passed(fp);
      if (id === 'T10') delete v.beforePasses;
      return v;
    }));
    expect(() => freeze('major', root)).toThrow(/T10 not validated or failed validation/);
  });

  it('refuses a validation taken before the latest file change (stale fingerprint)', () => {
    const root = taskSet((fp) => allTasks(() => passed(fp)));
    writeFileSync(path.join(root, 'tasks', 'T04', 'acceptance', 'a.spec.ts'), '// checks of T04, edited after validation\n');
    expect(() => freeze('major', root)).toThrow(/T01 validated before the latest file changes; re-run validate-task/);
  });

  it('covers config/images.json in the fingerprint', () => {
    const root = taskSet();
    writeFileSync(path.join(root, 'config', 'images.json'), '{"mailpit":"a"}');
    expect(Object.keys(hashFiles(root))).toContain('config/images.json');
  });
});
