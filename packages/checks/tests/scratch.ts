// Shared by the check-program tests: recorded tool output in fixtures/, and a scratch folder per
// test file (removed after its tests) holding numbered app folders written from a map of files.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll } from 'vitest';

/** Reads `fixtures/<group>/<name>` as text. */
export function fixtureReader(group: string): (name: string) => string {
  return (name) => readFileSync(fileURLToPath(new URL(`./fixtures/${group}/${name}`, import.meta.url)), 'utf8');
}

/** Each call of the returned function makes a new app folder holding the given files. */
export function scratchApps(name: string): (files?: Record<string, string>) => string {
  const scratch = mkdtempSync(path.join(tmpdir(), `joist-${name}-`));
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));
  let n = 0;
  return (files = {}) => {
    const root = path.join(scratch, `app-${++n}`);
    mkdirSync(root, { recursive: true });
    for (const [rel, text] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      writeFileSync(path.join(root, rel), text);
    }
    return root;
  };
}
