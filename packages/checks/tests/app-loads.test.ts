// T027: the `app-loads` check program. It loads the built app of the folder it is given; an
// operation without a policy (hidden from the typecheck by a suppression comment or a cast) makes
// the load fail with "a policy is required", which becomes a rule 3 finding at the operation's
// source file (FR-007; research D3). The apps here are small stand-ins written into a temporary
// folder: the built files throw exactly as the primitives' defineOperation does.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { check } from '../lib/app-loads.mjs';

const scratch = mkdtempSync(path.join(tmpdir(), 'joist-app-loads-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const DEFINE = `export function defineOperation(options) {
  if (options.policy === undefined) throw new Error(\`defineOperation \${options.name}: a policy is required\`);
  return options;
}
`;
const APP_SOURCE = "import { defineApp } from '@joistkit/primitives';\n\nexport default defineApp({ name: 'app', modules: [] });\n";

let n = 0;
/** Writes an app root with the given files (paths under apps/api) and returns it. */
function app(files: Record<string, string>): string {
  const root = path.join(scratch, `app-${++n}`);
  const all: Record<string, string> = { 'dist/primitives.js': DEFINE, 'src/app.ts': APP_SOURCE, ...files };
  for (const [rel, text] of Object.entries(all)) {
    const file = path.join(root, 'apps/api', rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  writeFileSync(path.join(root, 'apps/api/package.json'), JSON.stringify({ type: 'module' }));
  return root;
}
const run = (root: string, args = ['apps/api']) => check({ root, args });

const builtOperation = (name: string, policy: boolean) =>
  `import { defineOperation } from '../../../primitives.js';\nexport const op = defineOperation({\n  name: '${name}',\n  kind: 'query',${policy ? "\n  policy: 'public'," : ''}\n});\n`;

describe('joist-check app-loads', () => {
  it('gives no finding when the built app loads', async () => {
    const root = app({
      'dist/app.js': "import './tasks/server/operations/list.js';\nexport default { type: 'app', name: 'app' };\n",
      'dist/tasks/server/operations/list.js': builtOperation('list-tasks', true),
    });
    expect(await run(root)).toEqual({ findings: [] });
  });

  it('reports an operation without a policy as rule 3 at its source file and the line of its definition', async () => {
    const root = app({
      'dist/app.js': "import './tasks/server/operations/hidden.js';\nexport default { type: 'app', name: 'app' };\n",
      'dist/tasks/server/operations/hidden.js': builtOperation('hidden', false),
      'src/tasks/server/operations/hidden.ts': [
        "import { defineOperation } from '@joistkit/primitives';",
        '',
        '// the suppression comment sits here',
        'export const hidden = defineOperation({',
        "  name: 'hidden',",
        "  kind: 'query',",
        '});',
        '',
      ].join('\n'),
    });
    const result = await run(root);
    expect(result.error).toBeUndefined();
    expect(result.findings).toEqual([
      {
        rule: '3',
        code: 'operation-without-policy',
        file: 'apps/api/src/tasks/server/operations/hidden.ts',
        line: 4,
        message: 'Rule 3: the operation "hidden" declares no policy. Every operation states who may call it; there is no default.',
      },
    ]);
  });

  it('points at the right operation when a file defines several', async () => {
    const root = app({
      'dist/app.js': "import './tasks/server/operations/two.js';\nexport default { type: 'app', name: 'app' };\n",
      'dist/tasks/server/operations/two.js':
        "import { defineOperation } from '../../../primitives.js';\nexport const a = defineOperation({ name: 'first', policy: 'public' });\nexport const b = defineOperation({ name: 'second' });\n",
      'src/tasks/server/operations/two.ts': ["export const a = defineOperation({ name: 'first', policy: publicAccess });", '', 'export const b = defineOperation({', '  name: "second",', '} as never);', ''].join('\r\n'),
    });
    expect((await run(root)).findings.map((f) => `${f.file}:${f.line}`)).toEqual(['apps/api/src/tasks/server/operations/two.ts:3']);
  });

  it('finds the source file by the operation\'s name when the built file has no source beside it', async () => {
    const root = app({
      'dist/app.js': "import './bundle.js';\nexport default { type: 'app', name: 'app' };\n",
      'dist/bundle.js': "import { defineOperation } from './primitives.js';\nexport const op = defineOperation({ name: 'elsewhere' });\n",
      'src/notes/server/operations/elsewhere.ts': "export const elsewhere = defineOperation({\n  name: 'elsewhere',\n});\n",
      'src/notes/server/operations/other.ts': "export const other = defineOperation({\n  name: 'other',\n  policy: publicAccess,\n});\n",
    });
    expect((await run(root)).findings.map((f) => `${f.file}:${f.line}`)).toEqual(['apps/api/src/notes/server/operations/elsewhere.ts:1']);
  });

  it('falls back to the app definition file, line 1, when the operation cannot be found in the source', async () => {
    const root = app({
      'dist/app.js': "import { defineOperation } from './primitives.js';\nexport const op = defineOperation({ name: 'nowhere' });\nexport default { type: 'app', name: 'app' };\n",
    });
    const { findings } = await run(root);
    expect(findings.map((f) => `${f.rule} ${f.file}:${f.line}`)).toEqual(['3 apps/api/src/app.ts:1']);
    expect(findings[0]?.message).toContain('"nowhere"');
  });

  it('is an error, not a pass and not a rule 3 finding, when the app fails to load for another reason', async () => {
    const root = app({ 'dist/app.js': "throw new Error('the database url is not set');\n" });
    const result = await run(root);
    expect(result.findings).toEqual([]);
    expect(result.error).toMatch(/could not load .*apps\/api\/dist\/app\.js.*the database url is not set/);
  });

  it('is an error when the app is not built, has no app definition, or no folder is given', async () => {
    expect((await run(app({}))).error).toMatch(/apps\/api\/dist\/app\.js .*not found.*build/i);
    expect((await run(app({ 'dist/app.js': 'export default 3;\n' }))).error).toMatch(/defineApp/);
    expect((await run(app({}), [])).error).toMatch(/Usage: joist-check app-loads <folder>/);
  });
});
