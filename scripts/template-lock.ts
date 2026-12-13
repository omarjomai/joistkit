// Refreshes templates/web-business/pnpm-lock.yaml (research R5): generates a shell into a scratch
// folder outside the repository, resolves its dependencies with `pnpm install --lockfile-only`,
// and copies the lockfile back. pnpm may add release-age exceptions to pnpm-workspace.yaml for very
// new packages; that file is copied back too, and the change is printed so it can be reviewed.
// Run it when a template dependency pin or the vendored design-system release changes.
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createShell } from '../packages/cli/src/new.ts';
import { sh } from './run.ts';

const templateDir = fileURLToPath(new URL('../templates/web-business/', import.meta.url));
const scratch = mkdtempSync(path.join(tmpdir(), 'template-lock-'));
try {
  // The lockfile must not depend on the app name (research R5): use a name and check below.
  await createShell({ app: 'lock-probe', cwd: scratch, templateDir });
  const shell = path.join(scratch, 'lock-probe');
  sh('pnpm', ['install', '--lockfile-only'], { cwd: shell, stdio: ['ignore', 'inherit', 'inherit'] });
  const lock = readFileSync(path.join(shell, 'pnpm-lock.yaml'), 'utf8');
  if (lock.includes('lock-probe')) {
    console.error('The lockfile contains the app name; it must be name-independent (research R5).');
    process.exit(1);
  }
  copyFileSync(path.join(shell, 'pnpm-lock.yaml'), path.join(templateDir, 'pnpm-lock.yaml'));
  const before = readFileSync(path.join(templateDir, 'pnpm-workspace.yaml'), 'utf8');
  const after = readFileSync(path.join(shell, 'pnpm-workspace.yaml'), 'utf8');
  if (before !== after) {
    copyFileSync(path.join(shell, 'pnpm-workspace.yaml'), path.join(templateDir, 'pnpm-workspace.yaml'));
    console.log('pnpm-workspace.yaml changed during install (copied back); review the diff:\n' + after);
  }
  console.log('templates/web-business/pnpm-lock.yaml refreshed.');
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
