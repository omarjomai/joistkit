// T050: the shell builds and runs without the toolkit (quickstart V11, SC-008, constitution VI).
// The shell is generated outside the repository; its Docker build context is the shell folder alone,
// so the toolkit cannot be reached while the image is built. The built image and the shell's files
// must not mention the toolkit's location or its CLI.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { exec, freshScratch, generate, hashTree, httpStatus, ok, toolkitRoot, waitFor } from './e2e-helpers.ts';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const env = { APP_PORT: '43140' };
// The toolkit's locations (where it runs, and, for a WSL copy made by scripts/sync-wsl.sh, the tree
// it was copied from, which the script records in .sync-source) and its CLI path. A bare "/mnt/c/"
// is not used: Playwright and Vite ship lists of Windows browser paths.
const syncSource = path.join(toolkitRoot, '.sync-source');
const NEEDLES = [toolkitRoot.replace(/\/$/, ''), ...(existsSync(syncSource) ? [readFileSync(syncSource, 'utf8').trim()] : []), 'packages/cli/src'];
let shell: string;
const dc = (...args: string[]) => ok('docker', ['compose', ...args], shell, env);

beforeAll(() => {
  shell = generate('acme-portal', freshScratch('independent'));
});
afterAll(() => {
  exec('docker', ['compose', 'down', '-v', '--rmi', 'local', '--remove-orphans'], shell, env);
});

describe('the shell does not depend on the toolkit (V11)', () => {
  it('no shell file mentions the toolkit location or CLI', () => {
    expect(shell.startsWith(toolkitRoot)).toBe(false);
    for (const file of hashTree(shell).keys()) {
      if (file.endsWith('.tgz')) continue;
      const text = readFileSync(path.join(shell, file), 'utf8');
      for (const needle of NEEDLES) expect(text.includes(needle), `${file} mentions ${needle}`).toBe(false);
    }
  });

  it('the image builds from the shell folder alone and runs healthy', async () => {
    dc('up', '-d', '--build');
    await waitFor(async () => (await httpStatus(`http://localhost:${env.APP_PORT}/api/health`)) === 200, 90_000, 'health 200');
  });

  it('the built image holds no reference to the toolkit', () => {
    const app = dc('ps', '-q', 'app').trim();
    const image = ok('docker', ['inspect', '-f', '{{.Image}}', app], shell).trim();
    const pattern = NEEDLES.map((n) => `-e '${n}'`).join(' ');
    const r = exec('docker', ['run', '--rm', '--user', '0', '--entrypoint', 'sh', image, '-c', `grep -rIlF ${pattern} /app || true`], shell);
    expect(r.code).toBe(0);
    expect(r.out.trim()).toBe('');
  });
});
