// T026: seeded violations of rule 3 (every operation declares a policy) and of rule 5 (a): a
// generated file that is not current (specs/005-architecture-checks-verify/contracts/
// seeded-violations.md; FR-007, FR-009 a). An operation without a policy fails the API typecheck;
// hidden behind a type-suppression comment or a cast it passes the typecheck and fails the load
// check. Both are labelled rule 3.
import { beforeAll, describe, expect, it } from 'vitest';
import { expectPasses, seededApp, seededCase } from './seeded-helpers.ts';

const MODULE = 'apps/api/src/tasks/server/module.ts';
const HIDDEN = 'apps/api/src/tasks/server/operations/hidden.ts';
const LIST = 'apps/api/src/tasks/server/operations/list-tasks.ts';

// The module with the planted operation listed, so the built app loads it.
const moduleWithHidden = `import { defineModule } from '@joistkit/primitives';
import { hidden } from './operations/hidden.js';
import { listTasks } from './operations/list-tasks.js';
import { readTasks } from './policies.js';

export const tasks = defineModule({ id: 'tasks', policies: [readTasks], operations: [listTasks, hidden] });
`;
const operation = (before: string, after: string) => `import { defineOperation } from '@joistkit/primitives';
import { z } from 'zod';

${before}export const hidden = defineOperation({
  name: 'hidden',
  kind: 'query',
  input: z.object({}),
  output: z.object({ ok: z.boolean() }),
  handler: async () => ({ ok: true }),
}${after});
`;

let app: string;
beforeAll(() => {
  app = seededApp('seeded-rule3');
});

describe('the clean baseline', () => {
  it('passes the API typecheck, the load check and the generated-files check', async () => {
    await expectPasses(app, 'generated-current');
  });
});

describe('seeded violations', () => {
  it('r3-type: an operation without a policy fails the API typecheck as rule 3', async () => {
    const found = await seededCase(app, 'typecheck-api', { [HIDDEN]: operation('', '') }, [{ rule: '3', file: HIDDEN, line: 4 }]);
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain("Property 'policy' is missing");
  });

  it('r3-suppressed: behind a type-suppression comment it passes the typecheck and fails the load check as rule 3', async () => {
    const found = await seededCase(app, 'app-loads', { [HIDDEN]: operation('// @ts-expect-error the policy is left out\n', ''), [MODULE]: moduleWithHidden }, [{ rule: '3', file: HIDDEN, line: 5 }]);
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain('"hidden" declares no policy');
  });

  it('r3-suppressed: behind a cast it passes the typecheck and fails the load check as rule 3', async () => {
    const found = await seededCase(app, 'app-loads', { [HIDDEN]: operation('', ' as never'), [MODULE]: moduleWithHidden }, [{ rule: '3', file: HIDDEN, line: 4 }]);
    expect(found).toHaveLength(1);
  });

  it('r5-stale: an operation changed without regenerating the client fails the generated-files check as rule 5', async () => {
    const changed = `import { defineOperation } from '@joistkit/primitives';
import { z } from 'zod';
import { readTasks } from '../policies.js';

export const listTasks = defineOperation({
  name: 'list-tasks',
  kind: 'query',
  input: z.object({ limit: z.number().int().min(1).max(100).default(20), offset: z.number().int().min(0).default(0) }),
  output: z.object({ items: z.array(z.object({ id: z.string(), title: z.string(), done: z.boolean() })) }),
  policy: readTasks,
  handler: async () => ({ items: [] }),
});
`;
    const found = await seededCase(app, 'generated-current', { [LIST]: changed }, [{ rule: '5', file: 'apps/web/src/generated/api.ts', line: 1 }]);
    expect(found).toHaveLength(1);
  });
});

describe('with every case removed', () => {
  it('the three checks pass again', async () => {
    await expectPasses(app, 'generated-current');
  });
});
