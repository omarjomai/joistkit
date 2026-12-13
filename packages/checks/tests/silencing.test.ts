// T038: the `silencing` check program (FR-017). It searches the app's files for the markers that
// switch the duplication check off, for the comments that switch the security scan off, and for
// scan-ignore files below the app root. The marker texts are built from pieces here, so this
// file never holds one as literal text.
import { describe, expect, it } from 'vitest';
import { check } from '../lib/silencing.mjs';
import { scratchApps } from './scratch.ts';

const tree = scratchApps('silencing');

const DUP = ['js', 'cpd', ':', 'ignore'].join(''); // the duplication tool's marker, without -start / -end
const SCAN = ['no', 'sem', 'grep'].join(''); // the security scanner's ignore word
const SCAN_SHORT = ['no', 'sem'].join('');
const IGNORE_FILE = ['.sem', 'grep', 'ignore'].join('');

const run = async (files: Record<string, string>) => {
  const result = await check({ root: tree(files), args: [] });
  return { ...result, at: result.findings.map((f) => `${f.rule} | ${f.code} | ${f.file}:${f.line}`).sort() };
};

describe('joist-check silencing', () => {
  it('gives no finding for a clean tree, including the root scan-ignore file and the scanner\'s own flag name', async () => {
    const result = await run({
      'apps/api/src/a.ts': 'export const a = 1;\n',
      [IGNORE_FILE]: 'node_modules/\ndist/\n',
      'README.md': `The scan runs with --disable-${SCAN_SHORT} and --no-git-ignore.\nWe discuss ${SCAN_SHORT}antics and eco${SCAN_SHORT}.\n`,
      'joist.checks.json': '{ "checks": [] }\n',
    });
    expect(result.error).toBeUndefined();
    expect(result.findings).toEqual([]);
  });

  it('finds a duplication-ignore marker in any file type, in line and block comments, in any letter case', async () => {
    const result = await run({
      'apps/api/src/a.ts': `export const a = 1;\n// ${DUP}-start\nexport const b = 2;\n// ${DUP}-end\n`,
      'apps/web/src/styles.css': `/* ${DUP.toUpperCase()}-START */\n.a { color: red; }\n`,
      'apps/api/drizzle/0001_x.sql': `-- ${DUP}-start\nselect 1;\n`,
      'config/notes.yml': `key: value # ${DUP}-start\n`,
    });
    expect(result.at).toEqual([
      'silencing | duplication-ignore-marker | apps/api/drizzle/0001_x.sql:1',
      'silencing | duplication-ignore-marker | apps/api/src/a.ts:2',
      'silencing | duplication-ignore-marker | apps/api/src/a.ts:4',
      'silencing | duplication-ignore-marker | apps/web/src/styles.css:1',
      'silencing | duplication-ignore-marker | config/notes.yml:1',
    ]);
    expect(result.findings[0]?.message).toMatch(/switches the duplication check off/);
  });

  it('finds a security-scan ignore comment in its long and short form, with or without a rule id', async () => {
    const result = await run({
      'apps/api/src/a.ts': `const x = run(); // ${SCAN}\nconst y = run(); //${SCAN_SHORT}\n`,
      'apps/api/test/a.test.ts': `/* ${SCAN.toUpperCase()} */\n`,
      'pnpm-workspace.yaml': `packages: # ${SCAN}: some.rule.id\n`,
    });
    expect(result.at).toEqual([
      'silencing | security-ignore-comment | apps/api/src/a.ts:1',
      'silencing | security-ignore-comment | apps/api/src/a.ts:2',
      'silencing | security-ignore-comment | apps/api/test/a.test.ts:1',
      'silencing | security-ignore-comment | pnpm-workspace.yaml:1',
    ]);
    expect(result.findings[0]?.message).toMatch(/switches the security scan off/);
  });

  it('finds a scan-ignore file below the app root', async () => {
    const result = await run({
      [IGNORE_FILE]: 'node_modules/\n',
      [`apps/api/src/system/server/${IGNORE_FILE}`]: 'token-box.ts\n',
      [`apps/web/${IGNORE_FILE}`]: '*\n',
    });
    expect(result.at).toEqual([`silencing | scan-ignore-file | apps/api/src/system/server/${IGNORE_FILE}:1`, `silencing | scan-ignore-file | apps/web/${IGNORE_FILE}:1`]);
    expect(result.findings[0]?.message).toMatch(/only the one at the app root/);
  });

  it('does not search installed packages, vendored packages, build output, reports, the lockfile and the rule file', async () => {
    const marker = `// ${DUP}-start\n// ${SCAN}\n`;
    const result = await run({
      'node_modules/pkg/index.js': marker,
      'apps/api/node_modules/pkg/index.js': marker,
      'vendor/joistkit/x.js': marker,
      'apps/api/dist/a.js': marker,
      '.joist/tmp/report.json': marker,
      'playwright-report/index.html': marker,
      'test-results/x.txt': marker,
      '.git/config': marker,
      'pnpm-lock.yaml': marker,
      'config/semgrep-rules.yml': marker,
      'apps/api/src/clean.ts': 'export const clean = true;\n',
    });
    expect(result.findings).toEqual([]);
  });

  it('searches a module folder named vendor: only the vendored packages at the app root are skipped', async () => {
    const result = await run({ 'apps/web/src/notes/vendor/notes.css': `/* ${DUP}-start */\n` });
    expect(result.at).toEqual(['silencing | duplication-ignore-marker | apps/web/src/notes/vendor/notes.css:1']);
  });

  it('finds a lint config file below the app root, which would replace the app\'s lint rules there', async () => {
    const result = await run({
      'eslint.config.js': 'export default [];\n',
      'apps/web/src/notes/eslint.config.js': 'export default [{}];\n',
      'apps/api/eslint.config.mts': 'export default [];\n',
      'apps/api/src/eslint.config.json.ts': 'export const notAConfig = true;\n',
    });
    expect(result.at).toEqual(['silencing | lint-config-file | apps/api/eslint.config.mts:1', 'silencing | lint-config-file | apps/web/src/notes/eslint.config.js:1']);
    expect(result.findings[0]?.message).toMatch(/only eslint\.config\.js at the app root/);
  });

  it('reads Windows line ends and reports every hit of a file', async () => {
    const result = await run({ 'apps/api/src/a.ts': `// ${SCAN}\r\nexport const a = 1;\r\n// ${DUP}-start\r\n// ${SCAN}\r\n` });
    expect(result.at).toEqual(['silencing | duplication-ignore-marker | apps/api/src/a.ts:3', 'silencing | security-ignore-comment | apps/api/src/a.ts:1', 'silencing | security-ignore-comment | apps/api/src/a.ts:4']);
  });
});
