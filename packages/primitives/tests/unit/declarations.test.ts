// Apps compile against the package's emitted declarations (dist/*.d.ts), not its source. This
// builds them into a scratch folder and type-checks app-style code against them: an entity, a
// tenant operation, a module and an app root, as the shell's README describes.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkDeclarations } from '../declarations-helper.ts';

const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const consumer = `
import { text } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { can, defineApp, defineEntity, defineModule, defineOperation } from './dist/index.js';

export const task = defineEntity({ module: 'tasks', name: 'task', tenant: true, columns: { title: text('title').notNull(), secret: text('secret') }, sensitive: ['secret'] });
const createTasks = can('tasks.create');
export const createTask = defineOperation({
  name: 'create-task',
  kind: 'command',
  input: z.object({ title: z.string().min(1) }),
  output: task.schemas.select,
  policy: createTasks,
  handler: ({ input, tenant }) => tenant(task).insert(input),
});
const tasks = defineModule({ id: 'tasks', policies: [createTasks], entities: [task], operations: [createTask] });
export default defineApp({ name: 'app', modules: [tasks] });
export const title: string = task.schemas.insert.parse({ title: 'x' }).title;
`;

describe('emitted declarations (what apps compile against)', () => {
  it('build, and type-check app code that uses every server primitive', () => {
    const r = checkDeclarations({ pkg, consumer: { file: 'consumer.ts', source: consumer } });
    try {
      expect(r.build).toBe('');
      expect(r.check).toBe('');
    } finally {
      r.cleanup();
    }
  });
});
