// T025: shared by the seeded-violation tests (specs/005-architecture-checks-verify/contracts/
// seeded-violations.md). Each case is planted in a freshly generated app that has a second module
// (`tasks`) beside `system`; in the clean baseline `tasks` imports `system` only through its
// public entries. A case's owning check is run two ways: through the app's own runner, for the
// exit status the app's CI sees, and through the toolkit's runner and adapters (the code
// `joist verify` uses), for the findings with their rule label, file and line.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect } from 'vitest';
import { type CheckDef, readCheckList } from '../src/check-list.ts';
import type { Finding } from '../src/findings.ts';
import { type CheckOutcome, runChecks } from '../src/run-checks.ts';
import { exec, freshScratch, generate, ok } from './e2e-helpers.ts';

/** The second module and the public entries of `system`, as paths under the app root. */
const BASELINE: Record<string, string> = {
  // system: one public entry per side, so another module has an allowed way in (rule 1).
  'apps/api/src/system/server/public.ts': `// What other modules may import from this module.
export { health } from './operations/health.js';
`,
  'apps/web/src/system/web/labels.ts': `export const systemLabel = { en: 'System', ar: 'النظام' };
`,
  'apps/web/src/system/web/public.ts': `// What other modules may import from this module.
export { systemLabel } from './labels.js';
`,
  // tasks, server side.
  'apps/api/src/tasks/server/policies.ts': `import { can } from '@joistkit/primitives';

export const readTasks = can('tasks.read');
`,
  'apps/api/src/tasks/server/operations/list-tasks.ts': `import { defineOperation } from '@joistkit/primitives';
import { z } from 'zod';
import { readTasks } from '../policies.js';

export const listTasks = defineOperation({
  name: 'list-tasks',
  kind: 'query',
  input: z.object({ limit: z.number().int().min(1).max(100).default(20), offset: z.number().int().min(0).default(0) }),
  output: z.object({ items: z.array(z.object({ id: z.string(), title: z.string() })) }),
  policy: readTasks,
  handler: async () => ({ items: [] }),
});
`,
  'apps/api/src/tasks/server/health-name.ts': `import { health } from '../../system/server/public.js';

export const systemHealthName = health.name;
`,
  'apps/api/src/tasks/server/module.ts': `import { defineModule } from '@joistkit/primitives';
import { listTasks } from './operations/list-tasks.js';
import { readTasks } from './policies.js';

export const tasks = defineModule({ id: 'tasks', policies: [readTasks], operations: [listTasks] });
`,
  // tasks, web side.
  'apps/web/src/tasks/web/labels.ts': `import { systemLabel } from '../../system/web/public.js';

export const tasksLabels = { system: systemLabel };
`,
  'apps/web/src/tasks/web/pages/tasks-list.tsx': `import { defineListPage } from '@joistkit/web-primitives';

export const tasksList = defineListPage({
  id: 'tasks.list',
  path: '/tasks',
  title: { en: 'Tasks', ar: 'المهام' },
  operation: '/api/tasks/list-tasks',
  rows: 'items',
  columns: [{ field: 'title', label: { en: 'Title', ar: 'العنوان' } }],
  empty: { en: 'No tasks yet.', ar: 'لا توجد مهام بعد.' },
});
`,
};

function replaceIn(file: string, from: string, to: string): void {
  const before = readFileSync(file, 'utf8');
  const after = before.replace(from, to);
  if (after === before) throw new Error(`${file} does not contain: ${from}`);
  writeFileSync(file, after);
}

/** Generates and installs `acme-portal` with the `tasks` module, and regenerates the client. */
export function seededApp(scratchName: string): string {
  const root = generate('acme-portal', freshScratch(scratchName));
  ok('pnpm', ['install', '--frozen-lockfile'], root);
  for (const [rel, text] of Object.entries(BASELINE)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), text);
  }
  replaceIn(path.join(root, 'apps/api/src/app.ts'), "import { system } from './system/server/module.js';", "import { system } from './system/server/module.js';\nimport { tasks } from './tasks/server/module.js';");
  replaceIn(path.join(root, 'apps/api/src/app.ts'), 'modules: [system]', 'modules: [system, tasks]');
  replaceIn(path.join(root, 'apps/web/src/pages.ts'), "import type { SlotFill } from '@joistkit/web-primitives';", "import type { SlotFill } from '@joistkit/web-primitives';\nimport { tasksList } from './tasks/web/pages/tasks-list.js';");
  replaceIn(path.join(root, 'apps/web/src/pages.ts'), 'export const pages = [] as const;', 'export const pages = [tasksList] as const;');
  // Rule 4 (template 6): every operation has an isolation case. list-tasks holds no data yet.
  replaceIn(path.join(root, 'apps/api/test/isolation.db.test.ts'), "  'system.health': { exempt: 'reads no organization data' },", "  'system.health': { exempt: 'reads no organization data' },\n  'tasks.list-tasks': () => ({}),");
  ok('pnpm', ['gen:api'], root);
  return root;
}

/** Writes the files of a case; the returned function puts everything back as it was. */
export function plant(root: string, files: Record<string, string>): () => void {
  const previous = new Map<string, string | undefined>();
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(root, rel);
    previous.set(file, existsSync(file) ? readFileSync(file, 'utf8') : undefined);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  return () => {
    for (const [file, text] of previous) {
      if (text === undefined) rmSync(file, { force: true });
      else writeFileSync(file, text);
    }
  };
}

/** The entry `id` and everything it needs, in list order. */
function withNeeds(checks: CheckDef[], id: string): CheckDef[] {
  const wanted = new Set<string>();
  const add = (name: string) => {
    if (wanted.has(name)) return;
    const def = checks.find((c) => c.id === name);
    if (def === undefined) throw new Error(`The app's check list has no entry ${name}`);
    wanted.add(name);
    for (const need of def.needs ?? []) add(need);
  };
  add(id);
  return checks.filter((c) => wanted.has(c.id));
}

export interface TwoWays {
  /** The exit status of `node scripts/checks.mjs <needs...> <id>`: what the app's CI sees. */
  ciExit: number;
  ciOutput: string;
  /** The same entry through the toolkit's runner and adapters: what the verify report holds. */
  outcome: CheckOutcome;
}

/** Runs one check of the app's list both ways, with the entries it needs before it. */
export async function runCheck(root: string, id: string): Promise<TwoWays> {
  const { list } = readCheckList(root);
  const entries = withNeeds(list.checks, id);
  const ci = exec('node', ['scripts/checks.mjs', ...entries.map((c) => c.id)], root);
  const ran = await runChecks({ root, list: { tools: list.tools, checks: entries } });
  for (const need of ran.checks.filter((c) => c.id !== id)) {
    if (need.result !== 'passed') throw new Error(`${need.id}, which ${id} needs, did not pass: ${need.reason ?? JSON.stringify(need.findings)}`);
  }
  return { ciExit: ci.code, ciOutput: ci.out, outcome: ran.checks.find((c) => c.id === id) as CheckOutcome };
}

export async function expectPasses(root: string, id: string): Promise<void> {
  const r = await runCheck(root, id);
  expect(r.ciExit, `${id} through the app's runner:\n${r.ciOutput.slice(-3000)}`).toBe(0);
  expect(r.outcome.result, `${id}: ${r.outcome.reason ?? JSON.stringify(r.outcome.findings)}`).toBe('passed');
  expect(r.outcome.findings).toEqual([]);
}

export interface Expected {
  /** A rule number ("1" to "12") or a label such as "silencing". */
  rule: string;
  file: string;
  line?: number;
}

/** The check must fail both ways, with a finding for each expected rule and file (and line). */
export async function expectFails(root: string, id: string, expected: Expected[]): Promise<Finding[]> {
  const r = await runCheck(root, id);
  expect(r.ciExit, `${id} through the app's runner must fail:\n${r.ciOutput.slice(-2000)}`).not.toBe(0);
  expect(r.outcome.result, `${id}: ${r.outcome.reason ?? ''}`).toBe('failed');
  for (const e of expected) {
    const found = r.outcome.findings.find((f) => f.rule === e.rule && f.file === e.file && (e.line === undefined || f.line === e.line));
    expect(found, `a finding for ${JSON.stringify(e)} among ${JSON.stringify(r.outcome.findings.map((f) => `${f.rule} ${f.file}:${f.line}`))}`).toBeDefined();
  }
  return r.outcome.findings;
}

/** Plants a case, checks that its owning check fails as expected, and removes it again. */
export async function seededCase(root: string, id: string, files: Record<string, string>, expected: Expected[]): Promise<Finding[]> {
  const restore = plant(root, files);
  try {
    return await expectFails(root, id, expected);
  } finally {
    restore();
  }
}

/**
 * Text that a check of the toolkit itself would trip on (ignore markers, a security pattern) is
 * built from pieces at run time, so it is never stored as literal text in the toolkit.
 */
export const piece = (...parts: string[]) => parts.join('');
