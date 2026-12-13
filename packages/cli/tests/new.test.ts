import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CliError, createShell } from '../src/new.ts';

const fixture = fileURLToPath(new URL('./fixtures/template-mini/', import.meta.url));

let cwd: string;
beforeEach(async () => {
  cwd = await mkdtemp(path.join(tmpdir(), 'joist-new-'));
});
afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

const make = (opts: Partial<Parameters<typeof createShell>[0]> = {}) =>
  createShell({ app: 'acme-portal', cwd, templateDir: fixture, ...opts });

describe('createShell (contracts/cli-new.md, Behaviour)', () => {
  it('substitutes placeholders only in the listed files and writes LF endings', async () => {
    const result = await make();
    const root = path.join(cwd, 'acme-portal');
    expect(await readFile(path.join(root, 'README.md'), 'utf8')).toBe('# Acme Portal\n\nApp: acme-portal\n');
    expect(await readFile(path.join(root, 'nested/name.txt'), 'utf8')).toBe('name=acme-portal\n');
    // Not in the substitute list: placeholder kept, but the line ending is still normalized.
    expect(await readFile(path.join(root, 'other.txt'), 'utf8')).toBe('not substituted: __APP_NAME__\n');
    expect(result.files).toEqual(['README.md', 'bin.dat', 'nested/name.txt', 'other.txt']);
    expect(result.path).toBe('acme-portal');
  });

  it('does not copy template.json', async () => {
    await make();
    expect(await readdir(path.join(cwd, 'acme-portal'))).not.toContain('template.json');
  });

  it('does not copy the files template.json leaves out, and rejects an invalid leaveOut list', async () => {
    // A copy of the fixture whose manifest leaves out other.txt and nested/name.txt (the template
    // keeps its downloaded rule set this way: on disk, never copied).
    const tpl = path.join(cwd, 'tpl');
    await mkdir(path.join(tpl, 'nested'), { recursive: true });
    for (const f of ['README.md', 'bin.dat', 'nested/name.txt', 'other.txt']) await writeFile(path.join(tpl, f), await readFile(path.join(fixture, f)));
    const manifest = { version: 'test', substitute: ['README.md'], designSystem: '0.0.0', leaveOut: ['other.txt', 'nested/name.txt'] };
    await writeFile(path.join(tpl, 'template.json'), JSON.stringify(manifest));
    const result = await createShell({ app: 'acme-portal', cwd, templateDir: tpl });
    expect(result.files).toEqual(['README.md', 'bin.dat']);
    expect((await readdir(path.join(cwd, 'acme-portal'))).sort()).toEqual(['README.md', 'bin.dat']);

    await writeFile(path.join(tpl, 'template.json'), JSON.stringify({ ...manifest, leaveOut: 'other.txt' }));
    await expect(createShell({ app: 'acme-other', cwd, templateDir: tpl })).rejects.toThrow(/Invalid template.json/);
  });

  it('copies binary files byte for byte', async () => {
    await make();
    const out = await readFile(path.join(cwd, 'acme-portal/bin.dat'));
    expect(out.equals(await readFile(path.join(fixture, 'bin.dat')))).toBe(true);
  });

  it('accepts an existing empty target folder', async () => {
    await mkdir(path.join(cwd, 'acme-portal'));
    await make();
    expect((await readdir(path.join(cwd, 'acme-portal'))).sort()).toEqual(['README.md', 'bin.dat', 'nested', 'other.txt']);
  });

  it('refuses a non-empty target and writes nothing', async () => {
    await mkdir(path.join(cwd, 'acme-portal'));
    await writeFile(path.join(cwd, 'acme-portal/keep.txt'), 'mine');
    await expect(make()).rejects.toMatchObject({ code: 'TARGET_NOT_EMPTY', exitCode: 4 });
    expect(await readdir(path.join(cwd, 'acme-portal'))).toEqual(['keep.txt']);
    expect(await readdir(cwd)).toEqual(['acme-portal']);
  });

  it('refuses a target that is a file', async () => {
    await writeFile(path.join(cwd, 'acme-portal'), 'x');
    await expect(make()).rejects.toBeInstanceOf(CliError);
    expect(await readdir(cwd)).toEqual(['acme-portal']);
  });

  it('leaves no target and no temporary folder when a write fails mid-copy', async () => {
    let n = 0;
    await expect(
      make({
        onFileWritten: () => {
          if (++n === 2) throw new Error('disk full (injected)');
        },
      }),
    ).rejects.toMatchObject({ code: 'INTERNAL' });
    expect(await readdir(cwd)).toEqual([]);
  });

  it('leaves an existing empty target in place when a write fails', async () => {
    await mkdir(path.join(cwd, 'acme-portal'));
    await expect(
      make({
        onFileWritten: () => {
          throw new Error('injected');
        },
      }),
    ).rejects.toMatchObject({ code: 'INTERNAL' });
    expect(await readdir(cwd)).toEqual(['acme-portal']);
    expect(await readdir(path.join(cwd, 'acme-portal'))).toEqual([]);
  });
});
