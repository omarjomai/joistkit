// The plugin as a whole (spec 005, T031): what it exports, the rule label each rule carries for
// `joist verify`, which rule is on for which file of an app, that a freshly generated app is
// clean, and FR-012: the plugin's configs set only the plugin's own rules, so they can never switch
// off or replace a core, typescript-eslint or design-system rule.
import type { ESLint, Linter } from 'eslint';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import ds from '../../../design-system/eslint-config/index.js';
import plugin from '../../eslint/index.js';
import { createEslint, eachCase, errors, recommended, type Case } from './harness.ts';

const LABELS: Record<string, string> = { 'no-direct-request': '5', 'no-handwritten-route': '5', 'no-page-types': '5', 'page-content': '6', 'no-silencing': 'silencing' };
const IDS = Object.keys(LABELS).map((name) => `arch/${name}`).sort();
const lazy = (make: () => ESLint) => {
  let eslint: ESLint | undefined;
  return () => (eslint ??= make());
};

describe('@joistkit/checks/eslint: exports', () => {
  it('is the plugin of @joistkit/checks 0.1.0 with exactly five rules and one config list', () => {
    expect(plugin.meta).toEqual({ name: '@joistkit/checks', version: '0.1.0' });
    expect(Object.keys(plugin.rules ?? {}).sort()).toEqual(Object.keys(LABELS).sort());
    expect(Object.keys(plugin.configs)).toEqual(['recommended']);
  });

  it.each(Object.entries(LABELS))('%s states its architecture rule in meta.docs.joistRule: %s', (name, label) => {
    const meta = plugin.rules?.[name]?.meta;
    const docs = meta?.docs as { joistRule?: unknown; description?: unknown } | undefined;
    expect(meta?.type).toBe('problem');
    expect(docs?.joistRule).toBe(label);
    expect(typeof docs?.description).toBe('string');
  });

  it('gives that label in the rule metadata ESLint prints with json-with-metadata', async () => {
    const eslint = createEslint();
    const results = [
      ...(await eslint.lintText(`// eslint-disable-next-line no-console\ninterface A {}\nexport const f: A = fetch;`, { filePath: 'apps/web/src/notes/web/pages/p.tsx' })),
      ...(await eslint.lintText(`import express from 'express';\nexport const e = express;`, { filePath: 'apps/api/src/extra.ts' })),
    ];
    const formatter = await eslint.loadFormatter('json-with-metadata');
    const printed = JSON.parse(await formatter.format(results)) as { metadata: { rulesMeta: Record<string, { docs?: { joistRule?: unknown } }> } };
    expect(Object.fromEntries(Object.entries(printed.metadata.rulesMeta).map(([id, meta]) => [id, meta.docs?.joistRule]))).toEqual(
      Object.fromEntries(Object.entries(LABELS).map(([name, label]) => [`arch/${name}`, label])),
    );
  });
});

describe('the configs set only the rules of the plugin (FR-012)', () => {
  it('every config object switches on arch rules as errors, and nothing else', () => {
    const on = new Set<string>();
    for (const [name, list] of Object.entries(plugin.configs as Record<string, Linter.Config[]>)) {
      expect(list.length, name).toBeGreaterThan(0);
      for (const [i, config] of list.entries()) {
        const where = `${name}[${i}] ${config.name ?? ''}`;
        // An object without rules would be a global ignore: it would switch every check off for its files.
        const rules = Object.entries(config.rules ?? {});
        expect(rules.length, `${where}: no rules`).toBeGreaterThan(0);
        for (const [id, setting] of rules) {
          expect(id.startsWith('arch/') && id.slice('arch/'.length) in (plugin.rules ?? {}), `${where} sets ${id}`).toBe(true);
          expect(Array.isArray(setting) ? setting[0] : setting, `${where}: ${id}`).toBe('error');
          on.add(id);
        }
        expect(Object.keys(config).filter((key) => !['name', 'files', 'ignores', 'plugins', 'linterOptions', 'rules'].includes(key)), where).toEqual([]);
        expect(Object.keys(config.plugins ?? {}).filter((key) => key !== 'arch'), where).toEqual([]);
        if (config.plugins) expect(config.plugins.arch, where).toBe(plugin);
        expect(config.linterOptions ?? { noInlineConfig: true }, where).toEqual({ noInlineConfig: true });
      }
    }
    expect([...on].sort()).toEqual(IDS);
  });

  it('inline configuration is off for every file', async () => {
    const eslint = createEslint();
    for (const file of ['apps/web/src/main.tsx', 'apps/api/test/health.test.ts', 'scripts/checks.mjs']) {
      expect((await eslint.calculateConfigForFile(file))?.linterOptions?.noInlineConfig, file).toBe(true);
    }
  });
});

describe('which rule is on for which file of an app', () => {
  const REQUEST = 'no-direct-request';
  const ROUTE = 'no-handwritten-route';
  const SILENCING = 'no-silencing';
  const page = [REQUEST, 'no-page-types', SILENCING, 'page-content {"kind":"page"}'];
  const slots = [REQUEST, 'no-page-types {"inlineObjectTypes":"allow"}', SILENCING, 'page-content {"kind":"slots"}'];
  const eslint = lazy(() => createEslint());

  it.each<[string, string[]]>([
    ['apps/web/src/main.tsx', [REQUEST, SILENCING]],
    ['apps/web/src/notes/web/components/list.tsx', [REQUEST, SILENCING]],
    ['apps/web/src/notes/web/components/list.jsx', [REQUEST, SILENCING]],
    ['apps/web/src/notes/web/pages/notes-list.tsx', page],
    ['apps/web/src/notes/web/pages/notes-list.test.tsx', page],
    ['apps/web/src/notes/web/slots.tsx', slots],
    ['apps/web/src/notes/web/slots.ts', slots],
    ['apps/web/src/notes/web/x.test.tsx', [REQUEST, SILENCING]],
    ['apps/web/src/generated/api.ts', [SILENCING]],
    ['apps/web/test/start-page.test.tsx', [SILENCING]],
    ['apps/web/src/notes/tests/unit/x.test.ts', [SILENCING]],
    ['apps/web/vite.config.ts', [SILENCING]],
    ['apps/api/src/main.ts', [`${ROUTE} {"entry":true}`, SILENCING]],
    ['apps/api/src/app.ts', [ROUTE, SILENCING]],
    ['apps/api/src/notes/server/operations/create-note.ts', [ROUTE, SILENCING]],
    ['apps/api/src/notes/server/x.test.ts', [ROUTE, SILENCING]],
    ['apps/api/src/generated/schema.ts', [SILENCING]],
    ['apps/api/test/health.test.ts', [SILENCING]],
    ['apps/api/src/notes/tests/integration/x.test.ts', [SILENCING]],
    ['packages/contracts/src/index.ts', [SILENCING]],
    ['e2e/start-page.spec.ts', [SILENCING]],
    ['eslint.config.js', [SILENCING]],
  ])('%s', async (file, expected) => {
    const config = (await eslint().calculateConfigForFile(file)) as { rules?: Record<string, unknown[]> };
    const arch = Object.entries(config.rules ?? {}).filter(([id]) => id.startsWith('arch/'));
    expect(arch.map(([, setting]) => setting[0])).toEqual(arch.map(() => 2));
    expect(arch.map(([id, setting]) => [id.slice('arch/'.length), ...setting.slice(1).map((o) => JSON.stringify(o))].join(' ')).sort()).toEqual(expected);
  });
});

describe("beside the app's other lint rules (FR-012)", () => {
  // The lint config of a generated app: typescript-eslint's recommended rules, the design-system
  // rules on the web source, then the plugin's list, spread last.
  const WEB = 'apps/web/src/notes/web/x.ts';
  const API = 'apps/api/src/notes/server/x.ts';
  const app = lazy(() => createEslint({ before: [...(tseslint.configs.recommended as Linter.Config[]), ...ds.map((config) => ({ ...config, files: ['apps/web/src/**/*.{ts,tsx}'] }))] }));
  const SLOTS = `import { slot, type SlotProps } from '@joistkit/web-primitives';\nimport { noteDetail } from './pages/note-detail.tsx';\nfunction SlugPanel({ record }: SlotProps<typeof noteDetail.slots.sidebar>) {\n  return <p className="ml-2 text-sm text-[#ff0000]" onClick={() => void fetch('/api/notes/archive-note')}>/{record.slug}</p>;\n}\nexport const fills = [slot(noteDetail.slots.sidebar, SlugPanel)];`;

  it('one line that breaks rule 8 and rule 5 gets both findings (seed r8-and-r5-same-line)', async () => {
    const [result] = await app().lintText(SLOTS, { filePath: 'apps/web/src/notes/web/slots.tsx' });
    const found = result?.messages.map((m) => `${m.ruleId === 'no-restricted-syntax' ? m.message.split(':')[0] : m.ruleId}@${m.line}`);
    expect(found?.sort()).toEqual(['arch/no-direct-request@4', 'ds/no-arbitrary-value@4', 'ds/no-hex-color@4', 'ds/no-physical-direction@4']);
  });

  it('the design-system rule keeps all its entries after the plugin list is spread', async () => {
    const config = (await app().calculateConfigForFile('apps/web/src/notes/web/slots.tsx')) as { rules: Record<string, unknown[]> };
    expect(config.rules['no-restricted-syntax']).toEqual([2, ...(ds[0]?.rules?.['no-restricted-syntax'] as unknown[]).slice(1)]);
    expect(config.rules['arch/no-direct-request']).toEqual([2]);
  });

  const cases: Case[] = [
    ['an inline configuration cannot switch a design-system rule off', WEB, `/* eslint arch/no-direct-request: 0, no-restricted-syntax: "off" */\nexport const c = '#ff0000';\nexport const a = () => fetch('/api/x');`, ['arch/no-silencing@1', 'no-restricted-syntax@2', 'arch/no-direct-request@3']],
    ['a disable comment with a reason cannot either', WEB, `// eslint-disable-next-line no-restricted-syntax -- the brand color\nexport const c = '#ff0000';`, ['arch/no-silencing@1', 'no-restricted-syntax@2']],
    ['a require of a request library: both tools report it', 'apps/web/src/notes/web/load.cts', `const s = require('superagent');\nexport = s;`, ['@typescript-eslint/no-require-imports@1', 'arch/no-direct-request@1']],
    ['code that is no route keeps its typescript-eslint finding only', API, `declare const db: any, m: Map<string, number>;\nexport const a = db.delete(m.get('k'));`, ['@typescript-eslint/no-explicit-any@1']],
    ['@ts-ignore is a typescript-eslint finding, not silencing (D15)', API, `// @ts-ignore\nexport const a: number = "x";`, ['@typescript-eslint/ban-ts-comment@1']],
    ['@ts-nocheck too', API, `// @ts-nocheck\nexport const a: number = "x";`, ['@typescript-eslint/ban-ts-comment@1']],
    ['@ts-expect-error without a reason too', API, `// @ts-expect-error\nexport const a: number = "x";`, ['@typescript-eslint/ban-ts-comment@1']],
    ['@ts-expect-error with a reason passes', API, `// @ts-expect-error -- a reason that is long enough\nexport const a: number = "x";`, []],
  ];
  eachCase(cases, app);
});

describe('a freshly generated app (templates/web-business)', () => {
  const template = fileURLToPath(new URL('../../../../templates/web-business/', import.meta.url));
  const relative = (file: string) => path.relative(template, file).split(path.sep).join('/');
  const eslint = lazy(() => createEslint({ cwd: template }));
  const read = (file: string) => readFileSync(path.join(template, file), 'utf8');

  it('the list is in use: the rules of the app are on for its files', () => {
    expect(recommended().flatMap((config) => config.files ?? []).every((glob) => typeof glob === 'string' && glob.startsWith('apps/'))).toBe(true);
  });

  it('is clean: no finding and no warning in any script file', async () => {
    const results = await eslint().lintFiles(['.']);
    expect(results.map((r) => relative(r.filePath))).toEqual(
      expect.arrayContaining(['apps/api/src/main.ts', 'apps/api/src/system/server/operations/health.ts', 'apps/api/test/health.test.ts', 'apps/web/src/main.tsx', 'apps/web/src/pages.ts', 'apps/web/src/start-page.tsx', 'apps/web/src/generated/api.ts', 'apps/web/test/start-page.test.tsx', 'eslint.config.js', 'scripts/checks.mjs']),
    );
    expect(results.flatMap((r) => r.messages.map((m) => `${relative(r.filePath)}:${m.line} ${m.ruleId} ${m.message}`))).toEqual([]);
  });

  it('fails once a request call is planted in the start page', async () => {
    expect(await errors('apps/web/src/start-page.tsx', `export const ping = () => fetch('/api/health');\n${read('apps/web/src/start-page.tsx')}`, eslint())).toEqual(['arch/no-direct-request@1']);
  });

  it('fails once a route is planted in the server entry', async () => {
    const entry = read('apps/api/src/main.ts');
    const anchor = '  nest.enableShutdownHooks();';
    const seeded = entry.replace(anchor, `  nest.getHttpAdapter().get('/api/extra', (_req: Request, res: Response) => res.json({ ok: true }));\n${anchor}`);
    expect(seeded).not.toBe(entry);
    const line = entry.slice(0, entry.indexOf(anchor)).split('\n').length;
    expect(await errors('apps/api/src/main.ts', seeded, eslint())).toEqual([`arch/no-handwritten-route@${line}`, `arch/no-handwritten-route@${line}`]);
  });
});
