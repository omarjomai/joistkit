// T041: the app's own CI enforces the rules (FR-027, SC-001; contracts/seeded-violations.md,
// "CI per step"). For each of the 8 check steps that own a rule, one seeded case makes
// `bash scripts/ci.sh` fail at that step: the steps before it pass, the steps after it do not run,
// and the cleanup step still runs. The toolkit is not involved: only the app's own files run.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { exec } from './e2e-helpers.ts';
import { piece, plant, seededApp } from './seeded-helpers.ts';

const CI_PROJECT = 'acme-portal-ci';
let app: string;
let ids: string[];
beforeAll(() => {
  app = seededApp('seeded-ci');
  ids = (JSON.parse(readFileSync(path.join(app, 'joist.checks.json'), 'utf8')) as { checks: { id: string }[] }).checks.map((c) => c.id);
});
afterAll(() => {
  exec('docker', ['compose', '-p', CI_PROJECT, 'down', '-v', '--rmi', 'local', '--remove-orphans'], app);
});

const hidden = (before: string, after: string) => `import { defineOperation } from '@joistkit/primitives';
import { z } from 'zod';

${before}export const hidden = defineOperation({
  name: 'hidden',
  kind: 'query',
  input: z.object({}),
  output: z.object({ ok: z.boolean() }),
  handler: async () => ({ ok: true }),
}${after});
`;
const moduleWithHidden = `import { defineModule } from '@joistkit/primitives';
import { hidden } from './operations/hidden.js';
import { listTasks } from './operations/list-tasks.js';
import { readTasks } from './policies.js';

export const tasks = defineModule({ id: 'tasks', policies: [readTasks], operations: [listTasks, hidden] });
`;
const BLOCK = `export function normalizeTitle(input: string): string {
  const trimmed = input.trim();
  const collapsed = trimmed.replace(/\\s+/g, ' ');
  const limited = collapsed.slice(0, 120);
  const lowered = limited.toLowerCase();
  const dashed = lowered.replace(/[^a-z0-9]+/g, '-');
  const clean = dashed.replace(/^-+|-+$/g, '');
  return clean === '' ? 'untitled' : clean;
}
`;
const tokenBox = `import crypto from 'node:crypto';

export function openBox(key: Buffer, iv: Buffer, box: Buffer, tag: Buffer): string {
  const decipher = crypto.${piece('create', 'Decipher', 'iv')}('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(box), decipher.final()]).toString('utf8');
}
`;
const staleList = readFileSyncLater('apps/api/src/tasks/server/operations/list-tasks.ts', (text) => text.replace("title: z.string() }", "title: z.string(), done: z.boolean() }"));

/** Files are computed from the app once it exists. */
function readFileSyncLater(rel: string, change: (text: string) => string) {
  return () => {
    const before = readFileSync(path.join(app, rel), 'utf8');
    const after = change(before);
    if (after === before) throw new Error(`${rel} did not change`);
    return { [rel]: after };
  };
}

const CASES: [step: string, files: () => Record<string, string>][] = [
  ['typecheck-api', () => ({ 'apps/api/src/tasks/server/operations/hidden.ts': hidden('', '') })],
  ['app-loads', () => ({ 'apps/api/src/tasks/server/operations/hidden.ts': hidden('// @ts-expect-error the policy is left out\n', ''), 'apps/api/src/tasks/server/module.ts': moduleWithHidden })],
  ['generated-current', staleList],
  ['lint', () => ({ 'apps/web/src/tasks/web/load.ts': "export const load = () => fetch('/api/tasks/list-tasks');\n" })],
  ['boundaries', () => ({ 'apps/api/src/tasks/server/r1.ts': "import { system } from '../../system/server/module.js';\n\nexport const systemId = system.id;\n" })],
  ['duplication', () => ({ 'apps/api/src/tasks/server/title-a.ts': BLOCK, 'apps/web/src/tasks/web/title-b.ts': `export const titleLimit = 120;\n\n${BLOCK}` })],
  ['security', () => ({ 'apps/api/src/tasks/server/token-box.ts': tokenBox })],
  // Lint also reports ignore markers in script comments, and it runs first; a scan-ignore file in a
  // subfolder is a case that only the silencing step sees.
  ['silencing', () => ({ [`apps/api/src/tasks/server/${piece('.sem', 'grep', 'ignore')}`]: 'token-box.ts\n' })],
];

describe('the app\'s CI fails at the step that owns the rule', () => {
  it.each(CASES.map(([step, files]) => [step, files] as const))('%s', (step, files) => {
    const restore = plant(app, files());
    try {
      const r = exec('bash', ['scripts/ci.sh'], app);
      expect(r.code, r.out.slice(-3000)).not.toBe(0);
      const steps = [...r.out.matchAll(/^== CI step (\d+): .*\[([a-z0-9-]+)\]$/gm)].map((m) => m[2]);
      const at = ids.indexOf(step);
      expect(steps).toEqual([...ids.slice(0, at + 1), 'down']);
      expect(r.out).toContain(`CI failed at ${step} (exit`);
    } finally {
      restore();
    }
  });
});
