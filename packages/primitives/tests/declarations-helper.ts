// Apps compile against a package's emitted declarations (dist/*.d.ts), not its source. This helper
// builds a package into a scratch folder inside it, then type-checks app-style code against the
// built declarations (spec 004 finding: inferred declarations once leaked internal types). Toolkit
// packages that the package imports can be built into the scratch folder first and mapped by name.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const tsc = createRequire(import.meta.url).resolve('typescript/lib/tsc.js');
const run = (args: string[], cwd: string) => {
  const r = spawnSync(process.execPath, [tsc, '--pretty', 'false', ...args], { cwd, encoding: 'utf8' });
  return `${r.stdout}${r.stderr}`.trim();
};

export interface DeclarationCheck {
  /** The package folder (with tsconfig.build.json and src/). */
  pkg: string;
  /** App-style code; it imports the package as './dist/index.js'. */
  consumer: { file: string; source: string };
  /** Toolkit packages to build first, by package name, mapped for both builds. */
  deps?: { name: string; dir: string }[];
}

/** Builds and checks; returns every compiler message ('' when both steps are clean). */
export function checkDeclarations({ pkg, consumer, deps = [] }: DeclarationCheck): { build: string; check: string; cleanup: () => void } {
  const scratch = path.join(pkg, `.decl-check-${process.pid}`);
  mkdirSync(scratch, { recursive: true });
  const rel = (p: string) => path.relative(scratch, p).split(path.sep).join('/');
  const paths: Record<string, string[]> = {};
  // Each build extends the package's own tsconfig.build.json and sees the earlier builds by name.
  const buildInto = (dir: string, out: string, name: string): string => {
    const config = path.join(scratch, `tsconfig.${name}.json`);
    writeFileSync(
      config,
      JSON.stringify({
        extends: rel(path.join(dir, 'tsconfig.build.json')),
        compilerOptions: { rootDir: rel(path.join(dir, 'src')), outDir: rel(out), paths: { ...paths } },
        include: [`${rel(path.join(dir, 'src'))}/**/*`],
      }),
    );
    return run(['-p', config], scratch);
  };
  let build = '';
  for (const dep of deps) {
    const out = path.join(scratch, 'deps', dep.name.replace('/', '__'));
    build += buildInto(dep.dir, out, dep.name.replace(/[@/]/g, '_'));
    paths[dep.name] = [`./${rel(out)}/index.d.ts`];
  }
  build += buildInto(pkg, path.join(scratch, 'dist'), 'package');
  writeFileSync(path.join(scratch, consumer.file), consumer.source);
  const checkConfig = path.join(scratch, 'tsconfig.json');
  writeFileSync(
    checkConfig,
    JSON.stringify({
      extends: rel(path.join(pkg, '../../tsconfig.base.json')),
      compilerOptions: { noEmit: true, types: ['node'], paths },
      include: [consumer.file],
    }),
  );
  const check = run(['-p', checkConfig], scratch);
  return { build, check, cleanup: () => rmSync(scratch, { recursive: true, force: true }) };
}
