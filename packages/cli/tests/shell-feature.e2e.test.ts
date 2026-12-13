// Spec 004 (US1, US3, FR-006, FR-014, FR-022): the "Adding a feature" path of the shell README, in a
// freshly generated shell. Add a module with one tenant entity and one operation; the stale client
// fails `pnpm typecheck`; `pnpm gen:api` regenerates it; `db:generate` writes a migration for the
// entity only (the table barrel is read by drizzle-kit); the migration applies; the checks pass. Then
// (spec 004b, SC-004) a list page for the new list operation takes 2 hand-written web files.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { exec, freshScratch, generate, ok } from './e2e-helpers.ts';

const compose = ['compose', '-f', 'compose.yaml', '-f', 'compose.dev.yaml'];
const env = { DEV_DB_PORT: '43532', DATABASE_URL: 'postgres://app:app@127.0.0.1:43532/app' };
let shell: string;

const files: Record<string, string> = {
  'schema.ts': `import { defineEntity } from '@joistkit/primitives';
import { text } from 'drizzle-orm/pg-core';

export const task = defineEntity({ module: 'tasks', name: 'task', tenant: true, columns: { title: text('title').notNull() } });
`,
  'policies.ts': `import { can } from '@joistkit/primitives';

export const createTasks = can('tasks.create');
export const readTasks = can('tasks.read');
`,
  'operations/list-tasks.ts': `import { defineOperation } from '@joistkit/primitives';
import { z } from 'zod';
import { readTasks } from '../policies.js';
import { task } from '../schema.js';

export const listTasks = defineOperation({
  name: 'list-tasks',
  kind: 'query',
  input: z.object({ limit: z.number().int().min(1).max(100).default(20), offset: z.number().int().min(0).default(0) }),
  output: z.object({ items: z.array(task.schemas.select) }),
  policy: readTasks,
  handler: async ({ input, tenant }) => ({ items: await tenant(task).list({ limit: input.limit, offset: input.offset }) }),
});
`,
  'operations/create-task.ts': `import { defineOperation } from '@joistkit/primitives';
import { z } from 'zod';
import { createTasks } from '../policies.js';
import { task } from '../schema.js';

export const createTask = defineOperation({
  name: 'create-task',
  kind: 'command',
  input: z.object({ title: z.string().min(1) }),
  output: task.schemas.select,
  policy: createTasks,
  handler: ({ input, tenant }) => tenant(task).insert(input),
});
`,
  'module.ts': `import { defineModule } from '@joistkit/primitives';
import { createTask } from './operations/create-task.js';
import { listTasks } from './operations/list-tasks.js';
import { createTasks, readTasks } from './policies.js';
import { task } from './schema.js';

export const tasks = defineModule({ id: 'tasks', policies: [createTasks, readTasks], entities: [task], operations: [createTask, listTasks] });
`,
};

beforeAll(() => {
  shell = generate('acme-portal', freshScratch('feature'));
  ok('pnpm', ['install', '--frozen-lockfile'], shell);
  const dir = path.join(shell, 'apps/api/src/tasks/server');
  mkdirSync(path.join(dir, 'operations'), { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dir, name), text);
  const appTs = path.join(shell, 'apps/api/src/app.ts');
  const app = readFileSync(appTs, 'utf8');
  const changed = app
    .replace("import { system } from './system/server/module.js';", "import { system } from './system/server/module.js';\nimport { tasks } from './tasks/server/module.js';")
    .replace('modules: [system]', 'modules: [system, tasks]');
  expect(changed).not.toBe(app);
  writeFileSync(appTs, changed);
});
afterAll(() => {
  exec('docker', [...compose, 'down', '-v', '--remove-orphans'], shell, env);
});

describe('adding a feature to a fresh shell (shell README)', () => {
  it('pnpm typecheck fails while the generated client is stale, naming the files', () => {
    const r = exec('pnpm', ['typecheck'], shell, env);
    expect(r.code).not.toBe(0);
    expect(r.out).toContain('joist-gen --check: generated files are stale');
    expect(r.out).toContain('../web/src/generated/openapi.json');
    expect(r.out).toContain('../web/src/generated/api.ts');
    expect(r.out).toContain('src/generated/schema.ts');
  });

  it('pnpm gen:api regenerates them, and the client offers the new operation', () => {
    ok('pnpm', ['gen:api'], shell, env);
    expect(readFileSync(path.join(shell, 'apps/web/src/generated/api.ts'), 'utf8')).toContain('"/api/tasks/create-task"');
    expect(readFileSync(path.join(shell, 'apps/api/src/generated/schema.ts'), 'utf8')).toContain("export const tasks_task = tables['tasks_task'];");
  });

  it('db:generate writes a migration for the new entity only', () => {
    ok('pnpm', ['--filter', '@app/api', 'db:generate'], shell, env);
    const drizzle = path.join(shell, 'apps/api/drizzle');
    const added = readdirSync(drizzle).filter((f) => f.endsWith('.sql') && !f.startsWith('0000_'));
    expect(added).toHaveLength(1);
    expect(added[0]).toMatch(/^0001_/);
    const sql = readFileSync(path.join(drizzle, added[0] as string), 'utf8');
    expect(sql).toContain('CREATE TABLE "tasks_task"');
    expect(sql).toContain('"organization_id" text NOT NULL');
    expect(sql).not.toContain('joist_');
  });

  it('the migrations apply, and the checks pass again', () => {
    ok('pnpm', ['db:up'], shell, env);
    expect(ok('pnpm', ['db:migrate'], shell, env)).toContain('Migrations: 2 applied, database up to date.');
    const tables = ok('docker', [...compose, 'exec', '-T', 'db', 'psql', '-U', 'app', '-d', 'app', '-tAc', "select string_agg(table_name, ',' order by table_name) from information_schema.tables where table_schema = 'public'"], shell, env).trim();
    expect(tables).toBe('joist_audit_entries,joist_jobs,tasks_task');
    ok('pnpm', ['typecheck'], shell, env);
    ok('pnpm', ['lint'], shell, env);
    ok('pnpm', ['test'], shell, env);
  });

  it('a list page for the new list operation takes 2 hand-written web files, and the checks and build pass (spec 004b)', () => {
    const page = path.join(shell, 'apps/web/src/tasks/web/pages/tasks-list.tsx');
    mkdirSync(path.dirname(page), { recursive: true });
    writeFileSync(
      page,
      `import { defineListPage } from '@joistkit/web-primitives';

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
    );
    const pagesTs = path.join(shell, 'apps/web/src/pages.ts');
    const before = readFileSync(pagesTs, 'utf8');
    const after = before
      .replace("import type { SlotFill } from '@joistkit/web-primitives';", "import type { SlotFill } from '@joistkit/web-primitives';\nimport { tasksList } from './tasks/web/pages/tasks-list.js';")
      .replace('export const pages = [] as const;', 'export const pages = [tasksList] as const;');
    expect(after).not.toBe(before);
    writeFileSync(pagesTs, after);
    ok('pnpm', ['typecheck'], shell, env);
    ok('pnpm', ['lint'], shell, env);
    ok('pnpm', ['test'], shell, env);
    ok('pnpm', ['build'], shell, env);
    // A wrong column fails the checks.
    writeFileSync(page, readFileSync(page, 'utf8').replace("field: 'title'", "field: 'nope'"));
    expect(exec('pnpm', ['typecheck'], shell, env).code).not.toBe(0);
  });
});
