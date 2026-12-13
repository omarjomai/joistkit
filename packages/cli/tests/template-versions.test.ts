import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createShell } from '../src/new.ts';

// data-model.md "Profile template" and "Design-system release": template.json designSystem equals
// every design-system package version, and the vendored .tgz files match that version.
const root = new URL('../../../', import.meta.url);
const read = (rel: string) => JSON.parse(readFileSync(new URL(rel, root), 'utf8')) as Record<string, unknown>;

const template = read('templates/web-business/template.json') as { designSystem: string; primitives: string; webPrimitives: string; checks: string; version: string; substitute: string[] };
const packages = ['tokens', 'components', 'patterns', 'eslint-config'].map(
  (dir) => read(`packages/design-system/${dir}/package.json`) as { name: string; version: string },
);

describe('web-business template versions', () => {
  it('designSystem equals every design-system package version', () => {
    for (const p of packages) expect(`${p.name}@${p.version}`).toBe(`${p.name}@${template.designSystem}`);
  });

  it('vendors exactly one .tgz per package, at that version', () => {
    const vendored = readdirSync(fileURLToPath(new URL('templates/web-business/vendor/design-system/', root))).sort();
    const expected = packages
      .map((p) => `${p.name.replace('@', '').replace('/', '-')}-${template.designSystem}.tgz`)
      .sort();
    expect(vendored).toEqual(expected);
  });

  it('has a template version', () => {
    expect(template.version).toMatch(/^\d+$/);
  });

  it('primitives, webPrimitives and checks equal the package versions, and vendor exactly those .tgz files (specs 004, 004b, 005)', () => {
    const primitives = read('packages/primitives/package.json') as { version: string };
    const web = read('packages/web-primitives/package.json') as { version: string };
    const checks = read('packages/checks/package.json') as { version: string };
    expect(template.primitives).toBe(primitives.version);
    expect(template.webPrimitives).toBe(web.version);
    expect(template.checks).toBe(checks.version);
    const vendored = readdirSync(fileURLToPath(new URL('templates/web-business/vendor/joistkit/', root))).sort();
    expect(vendored).toEqual([`joistkit-checks-${checks.version}.tgz`, `joistkit-primitives-${primitives.version}.tgz`, `joistkit-web-primitives-${web.version}.tgz`]);
  });

  it('the check list names the template version and the pinned package manager, and gets the app name (spec 005)', () => {
    const list = read('templates/web-business/joist.checks.json') as { templateVersion: string; tools: Record<string, { requires?: string }>; checks: { env?: Record<string, string> }[] };
    const pkg = read('templates/web-business/package.json') as { packageManager: string };
    expect(list.templateVersion).toBe(template.version);
    expect(`pnpm@${list.tools.pnpm?.requires}`).toBe(pkg.packageManager);
    // The compose project of CI and verify is the app name plus "-ci": `joist new` writes the name.
    expect(template.substitute).toContain('joist.checks.json');
    const projects = new Set(list.checks.map((c) => c.env?.COMPOSE_PROJECT_NAME).filter((v) => v !== undefined));
    expect([...projects]).toEqual(['__APP_NAME__-ci']);
  });

  it('does not ship the security rule set, and pins how an app downloads it (spec 005 FR-014, as amended 2026-12-12)', async () => {
    // The registry rules may not be redistributed (Semgrep Rules License v1.0), so the template
    // leaves its local copy out and the app downloads the packs the benchmark froze (spec 002).
    const manifest = read('templates/web-business/template.json') as { leaveOut?: string[] };
    expect(manifest.leaveOut).toEqual(['config/semgrep-rules.yml']);
    const cwd = mkdtempSync(path.join(tmpdir(), 'joist-rules-'));
    try {
      const shell = await createShell({ app: 'acme-portal', cwd, templateDir: fileURLToPath(new URL('templates/web-business/', root)) });
      expect(shell.files).not.toContain('config/semgrep-rules.yml');
      expect(existsSync(path.join(cwd, 'acme-portal/config/semgrep-rules.yml'))).toBe(false);
      expect(shell.files).toContain('scripts/security-rules.mjs');
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }

    const script = (await import(new URL('templates/web-business/scripts/security-rules.mjs', root).href)) as { PACKS: string[]; RULES: string };
    expect(script.PACKS).toEqual(['p/javascript', 'p/typescript', 'p/react', 'p/nodejs', 'p/owasp-top-ten', 'p/secrets']);
    const frozen = /^packs=\(([^)]*)\)$/m.exec(readFileSync(new URL('benchmark/scripts/snapshot-semgrep-rules.sh', root), 'utf8'))?.[1]?.split(' ');
    expect(script.PACKS).toEqual(frozen);
    // The file the script writes is the file the security check reads.
    expect(script.RULES).toBe(/const RULES = '([^']+)'/.exec(readFileSync(new URL('packages/checks/lib/security.mjs', root), 'utf8'))?.[1]);
    expect(script.RULES).toBe('config/semgrep-rules.yml');

    // `pnpm security:rules` runs it, and CI runs it before the checks, only when the file is missing
    // and after installing the app's packages (the download needs them).
    const pkg = read('templates/web-business/package.json') as { scripts: Record<string, string>; devDependencies: Record<string, string> };
    expect(pkg.scripts['security:rules']).toBe('node scripts/security-rules.mjs');
    // The same YAML library version the benchmark froze the rules with.
    expect(pkg.devDependencies.yaml).toBe((read('benchmark/package.json') as { dependencies: Record<string, string> }).dependencies.yaml);
    const ci = readFileSync(new URL('templates/web-business/scripts/ci.sh', root), 'utf8');
    const guard = ci.indexOf('if [ ! -f config/semgrep-rules.yml ]; then');
    const install = ci.indexOf('pnpm install --frozen-lockfile ||', guard);
    const download = ci.indexOf('node scripts/security-rules.mjs ||', install);
    expect([guard, install, download].every((i) => i > -1)).toBe(true);
    expect(download).toBeLessThan(ci.indexOf('exec node scripts/checks.mjs'));
  });

  it('merges the downloaded packs as the benchmark did: one rule per id, a later pack wins, sorted by id', async () => {
    const { mergePacks } = (await import(new URL('templates/web-business/scripts/security-rules.mjs', root).href)) as { mergePacks: (texts: string[]) => Promise<{ id: string; v: number }[]> };
    const merged = await mergePacks(['rules:\n  - { id: b.rule, v: 1 }\n  - { id: a.rule, v: 1 }\n', 'rules:\n  - { id: b.rule, v: 2 }\n', 'rules: []\n']);
    expect(merged).toEqual([{ id: 'a.rule', v: 1 }, { id: 'b.rule', v: 2 }]);
  });

  it('pins Testcontainers as the toolkit does, for the isolation test on a real database (spec 006)', () => {
    const toolkit = read('package.json') as { devDependencies: Record<string, string> };
    const api = read('templates/web-business/apps/api/package.json') as { devDependencies: Record<string, string> };
    for (const name of ['testcontainers', '@testcontainers/postgresql']) expect(`${name}@${api.devDependencies[name]}`).toBe(`${name}@${toolkit.devDependencies[name]}`);
  });

  it('ships the primitives runtime migration unchanged as the first app migration', () => {
    const text = (rel: string) => readFileSync(new URL(rel, root), 'utf8');
    expect(text('templates/web-business/apps/api/drizzle/0000_joist_runtime.sql')).toBe(text('packages/primitives/src/migrations/0000_joist_runtime.sql'));
    const journal = read('templates/web-business/apps/api/drizzle/meta/_journal.json') as { entries: { tag: string }[] };
    expect(journal.entries.map((e) => e.tag)).toEqual(['0000_joist_runtime']);
  });
});
