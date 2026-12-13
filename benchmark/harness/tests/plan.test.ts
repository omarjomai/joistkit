// bench plan --adopt-manifest (protocol §6): after a check fix is re-validated and frozen, the plan moves
// to the new task set with the same seed and order, and the report counts earlier runs only once rechecked.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appendEvent } from '../src/events.ts';
import { writeJson } from '../src/io.ts';
import { fingerprintOf, freeze, hashFiles } from '../src/manifest.ts';
import { runDir } from '../src/paths.ts';
import { adoptManifest, createPlan, readPlan } from '../src/plan.ts';
import { writeReport } from '../src/report.ts';
import type { TaskSetManifest, TaskValidation } from '../src/schemas.ts';
import { record, writeTaskSet } from './helpers.ts';

// The plan records the machine; the test does not need Docker for it.
vi.mock('../src/machine.ts', () => ({ machineInfo: async () => ({ os: 'Linux', cpu: 'x', cores: 8, ramGb: 32, docker: '29' }) }));

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const IDS = Array.from({ length: 10 }, (_, i) => `T${String(i + 1).padStart(2, '0')}`);

/** What `bench validate-task --all` records when every task passes on the current files. */
function validateAll(root: string): void {
  const filesFingerprint = fingerprintOf(hashFiles(root));
  const passed: TaskValidation = { failsOnStart: true, passesOnReference: true, seedPasses: true, beforePasses: true, acceptanceSeconds: 120, filesFingerprint, at: '2026-12-08T10:00:00.000Z' };
  writeFileSync(path.join(root, 'validation.json'), JSON.stringify(Object.fromEntries(IDS.map((id) => [id, passed]))));
}

/** A kit frozen at 1.0.0. */
function frozenKit(): string {
  const root = mkdtempSync(path.join(os.tmpdir(), 'bench-plan-'));
  roots.push(root);
  writeTaskSet(root);
  validateAll(root);
  freeze('major', root);
  return root;
}

/** Protocol §6: fix a check, re-validate every task, freeze with a patch bump. */
function fixCheck(root: string, id = 'T04', text = '// checks of T04, fixed\n'): TaskSetManifest {
  writeFileSync(path.join(root, 'tasks', id, 'acceptance', 'a.spec.ts'), text);
  validateAll(root);
  return freeze('patch', root);
}

const planText = (root: string) => readFileSync(path.join(root, 'results', 'baseline', 'plan.json'), 'utf8');

describe('bench plan --adopt-manifest (protocol §6)', () => {
  it('records the task set version in a new plan, with an empty history', async () => {
    const root = frozenKit();
    const plan = await createPlan('baseline', 7, root);
    expect(plan).toMatchObject({ prngSeed: 7, manifestVersion: '1.0.0', manifestFingerprint: fingerprintOf(hashFiles(root)), manifestHistory: [] });
    await expect(createPlan('baseline', 8, root)).rejects.toThrow(/plans are never regenerated/);
  });

  it('moves the plan to the re-frozen set, keeping seed, order, creation date and machine', async () => {
    const root = frozenKit();
    const plan = await createPlan('baseline', 7, root);
    const v101 = fixCheck(root);
    const adopted = adoptManifest('baseline', 'T04 AC2 check fixed', root);
    expect(adopted).toMatchObject({ prngSeed: plan.prngSeed, order: plan.order, createdAt: plan.createdAt, machine: plan.machine, condition: 'baseline' });
    expect(adopted.manifestFingerprint).toBe(v101.fingerprint);
    expect(adopted.manifestVersion).toBe('1.0.1');
    expect(adopted.manifestHistory).toEqual([{ fingerprint: plan.manifestFingerprint, version: '1.0.0', replacedAt: expect.any(String), reason: 'T04 AC2 check fixed' }]);
    expect(readPlan('baseline', root)).toEqual(adopted);

    const v102 = fixCheck(root, 'T09', '// checks of T09, fixed\n');
    const again = adoptManifest('baseline', 'T09 AC3 check fixed', root);
    expect(again.manifestVersion).toBe('1.0.2');
    expect(again.manifestFingerprint).toBe(v102.fingerprint);
    expect(again.manifestHistory.map((h) => [h.version, h.fingerprint])).toEqual([
      ['1.0.0', plan.manifestFingerprint],
      ['1.0.1', v101.fingerprint],
    ]);
    expect(again.order).toEqual(plan.order);
    expect(again.prngSeed).toBe(7);
  });

  it('refuses without an existing plan', () => {
    const root = frozenKit();
    fixCheck(root);
    expect(() => adoptManifest('baseline', 'T04 AC2 check fixed', root)).toThrow(/No plan for baseline/);
    expect(existsSync(path.join(root, 'results', 'baseline', 'plan.json'))).toBe(false);
  });

  it('refuses when the files do not match the manifest (fix not re-validated and frozen)', async () => {
    const root = frozenKit();
    await createPlan('baseline', 7, root);
    const before = planText(root);
    writeFileSync(path.join(root, 'tasks', 'T04', 'acceptance', 'a.spec.ts'), '// fixed but not frozen\n');
    expect(() => adoptManifest('baseline', 'T04 AC2 check fixed', root)).toThrow(/Task set does not match manifest: changed tasks\/T04\/acceptance\/a\.spec\.ts/);
    expect(planText(root)).toBe(before);
  });

  it('refuses when the plan already uses the frozen set, a smoke condition, or an empty reason', async () => {
    const root = frozenKit();
    await createPlan('baseline', 7, root);
    const before = planText(root);
    expect(() => adoptManifest('baseline', 'nothing changed', root)).toThrow(/already uses task set 1\.0\.0/);
    expect(() => adoptManifest('smoke', 'x', root)).toThrow(/not planned/);
    fixCheck(root);
    expect(() => adoptManifest('baseline', '  ', root)).toThrow(/--reason/);
    expect(planText(root)).toBe(before);
  });

  it('lets the report count a run from the replaced set only after a recheck on the new set', async () => {
    const root = frozenKit();
    const plan = await createPlan('baseline', 7, root);
    const key = { condition: 'baseline' as const, agent: 'claude-code' as const, taskId: 'T01', attempt: 1 };
    const dir = runDir(key, root);
    writeJson(path.join(dir, 'run.json'), record({ manifestFingerprint: plan.manifestFingerprint }));
    appendEvent(dir, 'run.started');
    appendEvent(dir, 'run.completed');

    const v101 = fixCheck(root);
    expect(() => writeReport('baseline', root)).toThrow(/Plan uses task set 1\.0\.0 .*--adopt-manifest/);
    adoptManifest('baseline', 'T04 AC2 check fixed', root);
    expect(() => writeReport('baseline', root)).toThrow(/not rechecked on 1\.0\.1 \(run bench recheck <runId>\): baseline-claude-code-T01-1/);

    appendEvent(dir, 'run.rechecked', { index: 1, passed: true, results: [], manifestFingerprint: v101.fingerprint });
    const report = writeReport('baseline', root);
    expect(report.taskSetVersion).toBe('1.0.1');
    expect(report.earlierSetRuns).toEqual([
      { runId: 'baseline-claude-code-T01-1', state: 'completed', ranOn: { version: '1.0.0', fingerprint: plan.manifestFingerprint }, recheck: { index: 1, passed: true } },
    ]);
    expect(readFileSync(path.join(root, 'results', 'baseline', 'report.md'), 'utf8')).toContain('| baseline-claude-code-T01-1 | completed | 1.0.0 | passed (recheck 1) |');
  });
});
