// T033: seeded violations owned by the `lint` check (specs/005-architecture-checks-verify/
// contracts/seeded-violations.md; FR-009 b to d, FR-010, FR-012, FR-017): rule 5 (a direct request
// call, a second client, a hand-written route and controller, an API type in a page), rule 6 (a
// page file holding code of its own), rule 8 (the three design-system patterns), one line that
// breaks rule 8 and rule 5, and a lint disable comment. Every case runs against the app's final
// lint configuration, so one rule set cannot silently switch off another.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { expectPasses, seededApp, seededCase } from './seeded-helpers.ts';

const PAGE = 'apps/web/src/tasks/web/pages/tasks-list.tsx';
const page = (extra: string, title = "{ en: 'Tasks', ar: 'المهام' }") => `import { defineListPage } from '@joistkit/web-primitives';
${extra}
export const tasksList = defineListPage({
  id: 'tasks.list',
  path: '/tasks',
  title: ${title},
  operation: '/api/tasks/list-tasks',
  rows: 'items',
  columns: [{ field: 'title', label: { en: 'Title', ar: 'العنوان' } }],
  empty: { en: 'No tasks yet.', ar: 'لا توجد مهام بعد.' },
});
`;

let app: string;
beforeAll(() => {
  app = seededApp('seeded-lint');
});

describe('the clean baseline', () => {
  it('passes lint with the design-system rules and the architecture rules together', async () => {
    await expectPasses(app, 'lint');
  });
});

describe('seeded violations of rule 5', () => {
  it('r5-request: a direct request call in web source', async () => {
    const file = 'apps/web/src/tasks/web/load.ts';
    const found = await seededCase(app, 'lint', { [file]: "export const load = () => fetch('/api/tasks/list-tasks');\n" }, [{ rule: '5', file, line: 1 }]);
    expect(found.map((f) => f.code)).toEqual(['arch/no-direct-request']);
  });

  it('r5-client: a second client built by hand in web source', async () => {
    const file = 'apps/web/src/second-client.ts';
    const found = await seededCase(app, 'lint', { [file]: "import createClient from 'openapi-fetch';\n\nexport const client = createClient({ baseUrl: '/' });\n" }, [{ rule: '5', file, line: 1 }]);
    expect(found.map((f) => f.code)).toEqual(['arch/no-direct-request']);
  });

  it('r5-route: a route added in the server entry, and a controller in a module', async () => {
    const entry = 'apps/api/src/main.ts';
    const original = readFileSync(path.join(app, entry), 'utf8');
    const anchor = '  nest.enableShutdownHooks();';
    const changed = original.replace(anchor, `  nest.getHttpAdapter().get('/extra', (_req: Request, res: Response) => res.json({ ok: true }));\n${anchor}`);
    expect(changed).not.toBe(original);
    const routeLine = changed.split('\n').findIndex((line) => line.includes("'/extra'")) + 1;
    const controller = 'apps/api/src/tasks/server/tasks.controller.ts';
    const found = await seededCase(
      app,
      'lint',
      { [entry]: changed, [controller]: "import { Controller, Get } from '@nestjs/common';\n\n@Controller('tasks')\nexport class TasksController {\n  @Get()\n  list(): string[] {\n    return [];\n  }\n}\n" },
      [
        { rule: '5', file: entry, line: routeLine },
        { rule: '5', file: controller, line: 1 },
        { rule: '5', file: controller, line: 3 },
        { rule: '5', file: controller, line: 5 },
      ],
    );
    expect(new Set(found.map((f) => f.code))).toEqual(new Set(['arch/no-handwritten-route']));
  });

  it('r5-page-type: an API type declared in a page file', async () => {
    const found = await seededCase(app, 'lint', { [PAGE]: page('\ninterface Task {\n  id: string;\n  title: string;\n}\n') }, [{ rule: '5', file: PAGE, line: 3 }]);
    // The unused type is also an ordinary lint error; the rule 5 finding is the one this case is about.
    expect(found.filter((f) => f.rule === '5').map((f) => f.code)).toEqual(['arch/no-page-types']);
  });
});

describe('seeded violation of rule 6', () => {
  it('r6-page-content: a page file holding code of its own', async () => {
    const found = await seededCase(app, 'lint', { [PAGE]: page('\nexport function shout(text: string): string {\n  return text.toUpperCase();\n}\n') }, [{ rule: '6', file: PAGE, line: 3 }]);
    expect(found.map((f) => f.code)).toEqual(['arch/page-content']);
  });
});

describe('seeded violations of rule 8 (the design-system lint, as it is)', () => {
  it('r8-hex, r8-arbitrary, r8-physical: one per pattern, in a page', async () => {
    const title = "{\n    en: '#ff0000',\n    ar: 'w-[13px]',\n    fr: 'ml-2',\n  }";
    const found = await seededCase(app, 'lint', { [PAGE]: page('', title) }, [
      { rule: '8', file: PAGE, line: 7 },
      { rule: '8', file: PAGE, line: 8 },
      { rule: '8', file: PAGE, line: 9 },
    ]);
    expect(found.map((f) => `${f.code}:${f.line}`)).toEqual(['ds/no-hex-color:7', 'ds/no-arbitrary-value:8', 'ds/no-physical-direction:9']);
  });

  it('r8-and-r5-same-line: one line that breaks rule 8 and rule 5 gets both findings', async () => {
    const file = 'apps/web/src/both.tsx';
    const found = await seededCase(app, 'lint', { [file]: `export const Both = () => <button className="#00ff00" onClick={() => fetch('/api/x')} />;\n` }, [
      { rule: '8', file, line: 1 },
      { rule: '5', file, line: 1 },
    ]);
    expect(found.map((f) => `${f.rule} ${f.code}`).sort()).toEqual(['5 arch/no-direct-request', '8 ds/no-hex-color']);
  });
});

describe('seeded violation of the silencing rule', () => {
  it('s-lint: a lint disable comment is a finding, and it hides nothing', async () => {
    const file = 'apps/api/src/silenced.ts';
    const found = await seededCase(app, 'lint', { [file]: '// eslint-disable-next-line @typescript-eslint/no-unused-vars\nconst unused = 1;\nexport const used = 2;\n' }, [
      { rule: 'silencing', file, line: 1 },
      { rule: 'lint', file, line: 2 },
    ]);
    expect(found.map((f) => `${f.rule} ${f.code}`).sort()).toEqual(['lint @typescript-eslint/no-unused-vars', 'silencing arch/no-silencing']);
  });
});

// The lint rules treat a module's tests/ folder as tests, and a test beside source as source; both
// must also be run by the unit-test step, or a failing test there would pass CI (review of
// 2026-12-10).
describe('the test locations the lint rules know are run by the unit-test step', () => {
  const failing = "import { expect, it } from 'vitest';\n\nit('is seeded to fail', () => {\n  expect(1).toBe(2);\n});\n";
  it.each([
    ['a module\'s tests folder (api)', 'apps/api/src/tasks/tests/seeded.test.ts'],
    ['beside source (api)', 'apps/api/src/tasks/server/seeded.test.ts'],
    ['a module\'s tests folder (web)', 'apps/web/src/tasks/tests/seeded.test.ts'],
  ])('a failing test in %s fails unit-tests', async (_where, file) => {
    await seededCase(app, 'unit-tests', { [file]: failing }, [{ rule: 'tests', file }]);
  });
});

describe('with every case removed', () => {
  it('lint passes again', async () => {
    await expectPasses(app, 'lint');
  });
});
