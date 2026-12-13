// T042: the app's CI and `joist verify` read the same list (FR-023, SC-002, SC-004;
// contracts/seeded-violations.md, "Whole-run cases"). The runner lists the same commands, in the
// same order, as the verify report; a clean run's rules table is the table of template version 4;
// one verify run reports several violations at once; and a missing scanner is "could not run",
// never a pass, while every other check still runs.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cliMain, exec, ok } from './e2e-helpers.ts';
import { plant, seededApp } from './seeded-helpers.ts';

const CI_PROJECT = 'acme-portal-ci';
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
let app: string;
const verify = (env: NodeJS.ProcessEnv = {}) => exec(process.execPath, [cliMain, 'verify'], app, env);
const report = () => JSON.parse(readFileSync(path.join(app, '.joist/verify-report.json'), 'utf8')) as Report;

interface Report {
  ok: boolean;
  rules: { rule: string; part?: string; result: string; checks: string[]; spec?: string; note?: string }[];
  checks: { id: string; command: string; cwd: string; result: string; reason?: string; findings: { rule: string; file: string; line: number }[] }[];
}

beforeAll(() => {
  app = seededApp('ci-equals-verify');
});
afterAll(() => {
  exec('docker', ['compose', '-p', CI_PROJECT, 'down', '-v', '--rmi', 'local', '--remove-orphans'], app);
});

describe('one list, two readers', () => {
  it('a clean run passes; the runner lists the report\'s commands in the same order; the rules table is the one of template version 4', () => {
    const r = verify();
    expect(r.code, r.out.slice(-3000)).toBe(0);
    const listed = ok('node', ['scripts/checks.mjs', '--list'], app)
      .split('\n')
      .filter((line) => line.includes('\t'))
      .map((line) => line.split('\t') as [string, string, string]);
    const { checks, rules } = report();
    expect(checks.map((c) => c.id)).toEqual(listed.map(([id]) => id));
    for (const [id, cwd, command] of listed) {
      const check = checks.find((c) => c.id === id);
      expect(check?.cwd, id).toBe(cwd);
      // The same command; verify only adds its report arguments after it.
      expect(check?.command === command || check?.command.startsWith(`${command} `), `${id}: ${check?.command} vs ${command}`).toBe(true);
    }
    // contracts/evidence-report.md, "Rules table in template version 4", with rule 4's isolation test
    // (spec 006 T047, template version 6) passed and its static guard not built until 005b.
    expect(rules.map((r) => `${r.rule}${r.part ? ` (${r.part})` : ''} | ${r.result} | ${r.result === 'not-built' ? `spec ${r.spec}` : r.checks.join(', ')}`)).toEqual([
      '1 | passed | boundaries',
      '2 | not-built | spec 011',
      '3 (type level) | passed | typecheck-api, app-loads',
      '3 (graph half) | not-built | spec 011',
      '4 (isolation test) | passed | isolation',
      '4 (static guard) | not-built | spec 005b',
      '5 | passed | generated-current, lint, boundaries',
      '6 | passed | lint, boundaries',
      '7 | passed | boundaries',
      '8 | passed | lint',
      '9 | passed | duplication',
      '10 | passed | security',
      '11 | not-built | spec 005b',
      '12 | not-built | spec 010',
      'locations | not-built | spec 005b',
    ]);
    expect(rules.find((r) => r.rule === '8')?.note).toMatch(/005b/);
    expect(rules.some((r) => r.spec === '005')).toBe(false);
  });

  it('one verify run with three seeded cases from different checks reports all three and exits 5', () => {
    const restore = plant(app, {
      'apps/api/src/tasks/server/r1.ts': "import { system } from '../../system/server/module.js';\n\nexport const systemId = system.id;\n",
      'apps/web/src/tasks/web/load.ts': "export const load = () => fetch('/api/tasks/list-tasks');\n",
      'apps/api/src/tasks/server/title-a.ts': BLOCK,
      'apps/web/src/tasks/web/title-b.ts': `export const titleLimit = 120;\n\n${BLOCK}`,
    });
    try {
      const r = verify();
      expect(r.code, r.out.slice(-3000)).toBe(5);
      const { checks, ok: passed } = report();
      expect(passed).toBe(false);
      const finding = (id: string, rule: string, file: string) => checks.find((c) => c.id === id)?.findings.some((f) => f.rule === rule && f.file === file);
      expect(finding('boundaries', '1', 'apps/api/src/tasks/server/r1.ts')).toBe(true);
      expect(finding('lint', '5', 'apps/web/src/tasks/web/load.ts')).toBe(true);
      expect(finding('duplication', '9', 'apps/api/src/tasks/server/title-a.ts')).toBe(true);
      expect(checks.filter((c) => c.result === 'failed').map((c) => c.id).sort()).toEqual(['boundaries', 'duplication', 'lint']);
      // The run kept going after the failures: the container steps and the end-to-end tests passed.
      expect(checks.filter((c) => ['image', 'up', 'healthy', 'e2e', 'down'].includes(c.id)).map((c) => c.result)).toEqual(['passed', 'passed', 'passed', 'passed', 'passed']);
    } finally {
      restore();
    }
  });

  it('with the scanner hidden from the path, the security check could not run, naming the tool, and every other check still runs', () => {
    const PATH = (process.env.PATH ?? '').split(':').filter((dir) => !dir.endsWith('/.local/bin')).join(':');
    expect(exec('sh', ['-c', 'command -v semgrep'], app, { PATH }).code).not.toBe(0);
    const r = verify({ PATH });
    expect(r.code, r.out.slice(-3000)).toBe(5);
    const { checks } = report();
    const security = checks.find((c) => c.id === 'security');
    expect(security?.result).toBe('could-not-run');
    expect(security?.reason).toMatch(/Semgrep 1\.180\.0/);
    expect(checks.filter((c) => c.id !== 'security').map((c) => `${c.id}: ${c.result}`)).toEqual(checks.filter((c) => c.id !== 'security').map((c) => `${c.id}: passed`));
  });
});
