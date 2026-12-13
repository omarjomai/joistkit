// T047: the real template generates byte-identical trees and identical --json output (FR-004,
// SC-004); no generated file carries the scratch path, the user name or the host name; no .env file
// is generated (FR-016); the CLI uses only standard-library modules with no network, child-process
// or install path (FR-006).
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { hostname, tmpdir, userInfo } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { run } from '../src/main.ts';

const dirs: string[] = [];
async function generate(): Promise<{ dir: string; json: string }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'joist-determinism-'));
  dirs.push(dir);
  let json = '';
  const code = await run(['new', 'acme-portal', '--profile', 'web-business', '--json'], {
    cwd: dir,
    stdout: (s) => (json += s),
    stderr: () => {},
  });
  expect(code).toBe(0);
  return { dir, json };
}

async function hashes(root: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const full = path.join(entry.parentPath, entry.name);
    out[path.relative(root, full).split(path.sep).join('/')] = createHash('sha256').update(await readFile(full)).digest('hex');
  }
  return out;
}

let a: { dir: string; json: string };
let b: { dir: string; json: string };
beforeAll(async () => {
  a = await generate();
  b = await generate();
});
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true });
});

describe('determinism of joist new on the real template', () => {
  it('two generations are byte-identical', async () => {
    const ha = await hashes(path.join(a.dir, 'acme-portal'));
    expect(Object.keys(ha).length).toBeGreaterThan(30);
    expect(await hashes(path.join(b.dir, 'acme-portal'))).toEqual(ha);
  });

  it('the --json outputs are identical and list every file', async () => {
    expect(b.json).toBe(a.json);
    const files = (JSON.parse(a.json) as { files: string[] }).files;
    expect(files).toEqual(Object.keys(await hashes(path.join(a.dir, 'acme-portal'))).sort());
  });

  it('no file contains the scratch path, the user name or the host name', async () => {
    const root = path.join(a.dir, 'acme-portal');
    const needles = [a.dir, a.dir.split(path.sep).join('/'), userInfo().username, hostname()].filter((n) => n.length >= 4);
    for (const file of Object.keys(await hashes(root))) {
      if (file.endsWith('.tgz')) continue;
      const text = await readFile(path.join(root, file), 'utf8');
      for (const needle of needles) expect(text.includes(needle), `${file} contains ${needle}`).toBe(false);
    }
  });

  it('no .env file of any kind is generated', () => {
    const files = (JSON.parse(a.json) as { files: string[] }).files;
    expect(files.filter((f) => /(^|\/)\.env/.test(f))).toEqual([]);
  });

  it('the files behind `joist new` import only fs, path, util, url and process from the standard library', async () => {
    // Spec 005, task T013 (owner-approved change to the 003 contract, cli-new.md point 5):
    // `joist verify` starts the app's check commands, so "starts no process" now holds for
    // `joist new`. The files `joist new` loads are the ones reached from main.ts by static
    // imports; the verify files are loaded only when that command runs. The exact set is pinned
    // below, so a static import of a verify file from main.ts fails this test.
    const src = fileURLToPath(new URL('../src/', import.meta.url));
    const allowed = new Set(['node:fs', 'node:fs/promises', 'node:path', 'node:util', 'node:url', 'node:process']);
    const loaded = new Set<string>();
    const queue = ['main.ts'];
    while (queue.length > 0) {
      const file = queue.pop() as string;
      if (loaded.has(file)) continue;
      loaded.add(file);
      const code = await readFile(path.join(src, file), 'utf8');
      for (const m of code.matchAll(/from '([^']+)'/g)) {
        const spec = m[1] as string;
        if (spec.startsWith('./')) queue.push(spec.slice(2));
        else expect(allowed.has(spec), `${file} imports ${spec}`).toBe(true);
      }
    }
    expect([...loaded].sort()).toEqual(['app-name.ts', 'main.ts', 'new.ts', 'profiles.ts']);
  });

  it('every other CLI file uses only the standard library', async () => {
    const src = fileURLToPath(new URL('../src/', import.meta.url));
    for (const file of await readdir(src)) {
      const code = await readFile(path.join(src, file), 'utf8');
      for (const m of code.matchAll(/from '([^']+)'/g)) {
        const spec = m[1] as string;
        expect(spec.startsWith('./') || spec.startsWith('node:'), `${file} imports ${spec}`).toBe(true);
      }
    }
  });
});
