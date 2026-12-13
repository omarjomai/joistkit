// T028: seeded violations of the import rules (rules 1, 5 d, 6 and 7), owned by the `boundaries`
// check (specs/005-architecture-checks-verify/contracts/seeded-violations.md; FR-006, FR-009 d,
// FR-010, FR-011). Each case fails the check through the app's own runner and through verify's
// runner, with the right rule number, file and line; with the case removed the check passes.
import { beforeAll, describe, expect, it } from 'vitest';
import { expectPasses, plant, seededApp, seededCase } from './seeded-helpers.ts';

let app: string;
beforeAll(() => {
  app = seededApp('seeded-boundaries');
});

describe('the clean baseline', () => {
  it('passes: `tasks` imports `system` through both public entries, and its page is listed', async () => {
    await expectPasses(app, 'boundaries');
  });

  it('a type-only import from the generated client in a web module passes', async () => {
    const restore = plant(app, { 'apps/web/src/tasks/web/types.ts': "import type { paths } from '../../generated/api.js';\n\nexport type TaskPaths = paths;\n" });
    try {
      await expectPasses(app, 'boundaries');
    } finally {
      restore();
    }
  });
});

describe('seeded violations', () => {
  it('r1-server: a module imports another module past its server/public.ts (rule 1)', async () => {
    const file = 'apps/api/src/tasks/server/r1.ts';
    const found = await seededCase(app, 'boundaries', { [file]: "\nimport { system } from '../../system/server/module.js';\n\nexport const systemId = system.id;\n" }, [{ rule: '1', file, line: 2 }]);
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain('server/public.ts');
  });

  it('r1-web: web code of one module imports another module\'s page file, not its web/public.ts (rule 1)', async () => {
    const file = 'apps/web/src/system/web/r1.ts';
    const found = await seededCase(app, 'boundaries', { [file]: "import { tasksList } from '../../tasks/web/pages/tasks-list.js';\n\nexport const borrowed = tasksList;\n" }, [{ rule: '1', file, line: 1 }]);
    expect(found).toHaveLength(1);
  });

  it('r5-server-import: web code and a web test import server source (rule 5)', async () => {
    const source = 'apps/web/src/tasks/web/r5.ts';
    const test = 'apps/web/test/r5.test.ts';
    const found = await seededCase(
      app,
      'boundaries',
      {
        [source]: "import type { tasks } from '../../../../api/src/tasks/server/module.js';\n\nexport type TasksModule = typeof tasks;\n",
        [test]: "import type { tasks } from '../../api/src/tasks/server/module.js';\n\nexport type TasksModule = typeof tasks;\n",
      },
      [
        { rule: '5', file: source, line: 1 },
        { rule: '5', file: test, line: 1 },
      ],
    );
    expect(found).toHaveLength(2);
  });

  it('r6-client-value: a web module imports a value from the generated client, and a request library (rule 6)', async () => {
    const client = 'apps/web/src/tasks/web/r6.ts';
    const library = 'apps/web/src/tasks/web/r6-library.ts';
    const found = await seededCase(
      app,
      'boundaries',
      {
        [client]: "import { createApiClient } from '../../generated/api.js';\n\nexport const client = createApiClient;\n",
        [library]: "import axios from 'axios';\n\nexport const http = axios;\n",
      },
      [
        { rule: '6', file: client, line: 1 },
        { rule: '6', file: library, line: 1 },
      ],
    );
    expect(found).toHaveLength(2);
  });

  it('r7-http: module server code imports the HTTP framework (rule 7)', async () => {
    const file = 'apps/api/src/tasks/server/r7-http.ts';
    const found = await seededCase(app, 'boundaries', { [file]: "import { Controller } from '@nestjs/common';\n\nexport const controller = Controller;\n" }, [{ rule: '7', file, line: 1 }]);
    expect(found).toHaveLength(1);
    expect(found[0]?.message).not.toContain('node_modules');
  });

  it('r7-ui: module server code imports a UI library (rule 7)', async () => {
    const file = 'apps/api/src/tasks/server/r7-ui.ts';
    const found = await seededCase(app, 'boundaries', { [file]: "import { useState } from 'react';\n\nexport const state = useState;\n" }, [{ rule: '7', file, line: 1 }]);
    expect(found).toHaveLength(1);
  });
});

describe('with every case removed', () => {
  it('the check passes again', async () => {
    await expectPasses(app, 'boundaries');
  });
});
