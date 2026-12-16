// T008: workspace roots and path confinement (spec 015 FR-011, FR-014; data-model "Workspace root
// and path argument"; contracts/mcp-protocol.md "Roots").
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { resolveInside, rootsFromUris } from '../src/roots.ts';
import { TestClient, until } from './client.ts';

const scratch = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'joist-mcp-roots-')));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const root = path.join(scratch, 'work');
const sibling = path.join(scratch, 'work-other');
const outside = path.join(scratch, 'outside');
for (const dir of [path.join(root, 'app', 'src'), sibling, outside]) mkdirSync(dir, { recursive: true });
// A link inside the root that points outside it (a junction on Windows needs no extra rights).
symlinkSync(outside, path.join(root, 'link'), process.platform === 'win32' ? 'junction' : 'dir');

describe('resolveInside', () => {
  it('accepts the root itself, a sub-folder, a relative path and a folder that does not exist yet', () => {
    expect(resolveInside([root], undefined)).toBe(root);
    expect(resolveInside([root], 'app')).toBe(path.join(root, 'app'));
    expect(resolveInside([root], path.join(root, 'app', 'src'))).toBe(path.join(root, 'app', 'src'));
    expect(resolveInside([root], 'app/new-folder')).toBe(path.join(root, 'app', 'new-folder'));
  });
  it('resolves a relative path against the first root and accepts a path inside a later root', () => {
    expect(resolveInside([sibling, root], 'app')).toBe(path.join(sibling, 'app'));
    expect(resolveInside([sibling, root], path.join(root, 'app'))).toBe(path.join(root, 'app'));
  });
  it('refuses "..", a sibling with the same name prefix, and a link that leads outside', () => {
    expect(resolveInside([root], '..')).toBeUndefined();
    expect(resolveInside([root], '../outside')).toBeUndefined();
    expect(resolveInside([root], sibling)).toBeUndefined();
    expect(resolveInside([root], 'link')).toBeUndefined();
    expect(resolveInside([root], 'link/x')).toBeUndefined();
  });
  it.runIf(process.platform === 'win32')('compares paths without regard to case on Windows', () => {
    expect(resolveInside([root], root.toUpperCase())).toBeDefined();
  });
});

describe('rootsFromUris', () => {
  it('keeps file URIs only, as real paths', () => {
    expect(rootsFromUris([pathToFileURL(root).href, 'https://example.com/x', 42])).toEqual([root]);
  });
});

describe('roots from the client', () => {
  it('asks for the roots after initialization and again when the client says they changed', async () => {
    const client = TestClient.inProcess({ cwd: outside, roots: [root] });
    await client.initialize();
    expect(await until(() => client.rootRequests === 1)).toBe(true);
    client.notify('notifications/roots/list_changed');
    expect(await until(() => client.rootRequests === 2)).toBe(true);
    await client.close();
  });

  it('uses the start folder when the client has no roots capability, or returns none', async () => {
    for (const roots of [null, []]) {
      const client = TestClient.inProcess({ cwd: root, roots });
      await client.initialize();
      const inside = await client.call('read_report', { app: 'app' });
      expect(inside.structuredContent.error.code).toBe('NO_REPORT');
      const out = await client.call('read_report', { app: outside });
      expect(out.structuredContent.error.code).toBe('OUTSIDE_ROOTS');
      await client.close();
    }
  });

  it('checks paths against the client roots, not the start folder', async () => {
    const client = TestClient.inProcess({ cwd: outside, roots: [root] });
    await client.initialize();
    // Sent right after initialization: the call waits for the roots answer.
    expect((await client.call('read_report', { app: outside })).structuredContent.error.code).toBe('OUTSIDE_ROOTS');
    expect((await client.call('read_report', {})).structuredContent.error.code).toBe('NO_REPORT');
    await client.close();
  });
});
