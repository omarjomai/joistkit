// T048 helper: generates `acme-portal` from the real template into a temporary folder and prints
// "sha256  path" for every file, then the sha256 of the --json output. Run it on Windows and in WSL
// and compare the two outputs (quickstart V9, SC-004).
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { run } from '../packages/cli/src/main.ts';

const cwd = mkdtempSync(path.join(tmpdir(), 'hash-shell-'));
try {
  let json = '';
  const code = await run(['new', 'acme-portal', '--profile', 'web-business', '--json'], {
    cwd,
    stdout: (s) => (json += s),
    stderr: (s) => process.stderr.write(s),
  });
  if (code !== 0) throw new Error(`joist new exited ${code}: ${json}`);
  const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
  for (const file of (JSON.parse(json) as { files: string[] }).files) {
    console.log(`${sha(readFileSync(path.join(cwd, 'acme-portal', file)))}  ${file}`);
  }
  console.log(`${sha(json)}  (--json output)`);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
