// Shared by the release scripts (ds-release.ts, primitives-release.ts): builds nothing, only packs.
// Each package is packed twice into separate temporary folders and the bytes are compared, so a
// vendored .tgz is reproducible. The verified files then replace the contents of a vendor folder.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { sh } from './run.ts';

export const sha256 = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex');

/** Compiles a package with its tsconfig.build.json after removing its old dist/. */
export function buildPackage(dir: string): void {
  const tsc = createRequire(import.meta.url).resolve('typescript/lib/tsc.js');
  rmSync(path.join(dir, 'dist'), { recursive: true, force: true });
  sh(process.execPath, [tsc, '-p', 'tsconfig.build.json'], { cwd: dir });
}

function packAll(dirs: readonly string[]): Map<string, string> {
  const out = mkdtempSync(path.join(tmpdir(), 'joist-pack-'));
  for (const dir of dirs) sh('pnpm', ['pack', '--pack-destination', out], { cwd: dir });
  return new Map(readdirSync(out).map((f) => [f, path.join(out, f)]));
}

/**
 * Packs every package twice, checks the two packs are byte-identical, and copies the result into
 * `vendor` (emptied first). Exits the process with a message if packing is not reproducible.
 */
export function packIntoVendor(dirs: readonly string[], vendor: string): void {
  const first = packAll(dirs);
  const second = packAll(dirs);
  const differing = [...first].filter(([f, p]) => !second.has(f) || sha256(p) !== sha256(second.get(f) as string)).map(([f]) => f);
  if (first.size !== dirs.length || differing.length > 0) {
    console.error(`pnpm pack is not reproducible for: ${differing.join(', ') || '(missing files)'}`);
    process.exit(1);
  }
  rmSync(vendor, { recursive: true, force: true });
  mkdirSync(vendor, { recursive: true });
  for (const [f, p] of [...first].sort()) {
    copyFileSync(p, path.join(vendor, f));
    console.log(`${f}  sha256:${sha256(p)}`);
  }
  for (const p of [...first.values(), ...second.values()]) rmSync(path.dirname(p), { recursive: true, force: true });
}
