// Releases @joistkit/primitives (spec 004 research R2), @joistkit/web-primitives (spec 004b
// research R2) and @joistkit/checks (spec 005 research D1) into the web-business template: checks
// that template.json names every package version, builds the two primitives packages (primitives
// with its SQL migration; the check package is plain JavaScript and has no build), packs each twice
// to confirm identical bytes, then replaces the vendored .tgz files. Run `pnpm ds:release` first:
// the web package builds against the design-system packages' dist/.
// After a release: refresh the template lockfile (`pnpm template:lock`) and bump the template version.
import { copyFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPackage, packIntoVendor } from './pack.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const vendor = path.join(root, 'templates/web-business/vendor/joistkit');
const PACKAGES = [
  { dir: path.join(root, 'packages/primitives'), templateKey: 'primitives', build: true },
  { dir: path.join(root, 'packages/web-primitives'), templateKey: 'webPrimitives', build: true },
  { dir: path.join(root, 'packages/checks'), templateKey: 'checks', build: false },
] as const;

const template = JSON.parse(readFileSync(path.join(root, 'templates/web-business/template.json'), 'utf8')) as Record<string, unknown>;
for (const p of PACKAGES) {
  const { name, version } = JSON.parse(readFileSync(path.join(p.dir, 'package.json'), 'utf8')) as { name: string; version: string };
  if (template[p.templateKey] !== version) {
    console.error(`templates/web-business/template.json ${p.templateKey} is ${String(template[p.templateKey] ?? '(missing)')}; set it to ${version} (${name}) first.`);
    process.exit(1);
  }
}

for (const p of PACKAGES) if (p.build) buildPackage(p.dir);
const migrations = path.join(root, 'packages/primitives/src/migrations');
mkdirSync(path.join(root, 'packages/primitives/dist/migrations'), { recursive: true });
for (const f of readdirSync(migrations)) copyFileSync(path.join(migrations, f), path.join(root, 'packages/primitives/dist/migrations', f));
packIntoVendor(
  PACKAGES.map((p) => p.dir),
  vendor,
);
console.log('Released @joistkit/primitives, @joistkit/web-primitives and @joistkit/checks into templates/web-business/vendor/joistkit/ (packed twice, identical bytes).');
