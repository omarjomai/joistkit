// Releases the design-system starter packages into the web-business template (research R4,
// data-model.md "Design-system release"): checks that the four versions are equal, builds the TSX
// packages, packs each twice to confirm identical bytes, then replaces the vendored .tgz files.
// After a release: refresh the template lockfile (`pnpm template:lock`) and bump the template version.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPackage, packIntoVendor } from './pack.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const dsRoot = path.join(root, 'packages/design-system');
const vendor = path.join(root, 'templates/web-business/vendor/design-system');
const PACKAGES = ['tokens', 'components', 'patterns', 'eslint-config'];
const BUILT = new Set(['tokens', 'components', 'patterns']);

const read = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as { name: string; version: string };
const manifests = PACKAGES.map((dir) => ({ dir, ...read(path.join(dsRoot, dir, 'package.json')) }));
const versions = new Set(manifests.map((m) => m.version));
if (versions.size !== 1) {
  console.error(`Design-system packages must share one version; found: ${manifests.map((m) => `${m.name}@${m.version}`).join(', ')}`);
  process.exit(1);
}
const [version] = versions;
const template = JSON.parse(readFileSync(path.join(root, 'templates/web-business/template.json'), 'utf8')) as { designSystem: string };
if (template.designSystem !== version) {
  console.error(`templates/web-business/template.json designSystem is ${template.designSystem}; set it to ${version} first.`);
  process.exit(1);
}

for (const m of manifests.filter((m) => BUILT.has(m.dir))) buildPackage(path.join(dsRoot, m.dir));
packIntoVendor(manifests.map((m) => path.join(dsRoot, m.dir)), vendor);
console.log(`Released design-system ${version} into templates/web-business/vendor/design-system/ (packed twice, identical bytes).`);
