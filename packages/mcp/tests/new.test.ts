// T031: the `new` tool (specs/015-mcp-server/spec.md User Story 4; contracts/tools.md). The valid
// call runs the real CLI from a temporary copy of the CLI and the template (research R10), so it
// does not depend on how the checkout's folder stores its files.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TestClient } from './client.ts';
import { check } from './schema-check.ts';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const scratch = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'joist-mcp-new-')));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const toolkit = path.join(scratch, 'toolkit');
const cliMain = path.join(toolkit, 'packages/cli/src/main.ts');
const root = path.join(scratch, 'work');
const outside = path.join(scratch, 'outside');

beforeAll(() => {
  cpSync(path.join(REPO, 'packages/cli/src'), path.join(toolkit, 'packages/cli/src'), { recursive: true, dereference: true });
  cpSync(path.join(REPO, 'packages/cli/package.json'), path.join(toolkit, 'packages/cli/package.json'));
  cpSync(path.join(REPO, 'templates/web-business'), path.join(toolkit, 'templates/web-business'), { recursive: true, dereference: true, filter: (from) => !from.includes('node_modules') });
  for (const dir of [root, outside]) mkdirSync(dir, { recursive: true });
});

async function ready(options: { fromCopy?: boolean } = {}) {
  const client = TestClient.inProcess({ cwd: root, allowWrites: true, ...(options.fromCopy ? { cliMain } : {}) });
  await client.initialize();
  return client;
}
const empty = (dir: string) => !existsSync(dir) || readdirSync(dir).length === 0;

describe('new', () => {
  it("creates the app inside the workspace root and returns the CLI's document, fitting the output schema", async () => {
    const client = await ready({ fromCopy: true });
    const result = await client.call('new', { name: 'acme-portal', profile: 'web-business' });
    expect(result.isError).toBe(false);
    expect(result.structuredContent).toMatchObject({ ok: true, command: 'new', app: 'acme-portal', path: 'acme-portal', profile: 'web-business' });
    expect(result.structuredContent.files).toContain('package.json');
    expect(result.content[0].text).toBe(`Created acme-portal/ (web-business, ${result.structuredContent.files.length} files).`);
    expect(existsSync(path.join(root, 'acme-portal', 'package.json'))).toBe(true);
    const { tools } = (await client.request('tools/list')).result;
    expect(check(tools.find((t: { name: string }) => t.name === 'new').outputSchema, result.structuredContent)).toEqual([]);
    await client.close();
  }, 60_000);

  it('creates the app in a sub-folder given as directory', async () => {
    const client = await ready({ fromCopy: true });
    mkdirSync(path.join(root, 'apps'), { recursive: true });
    const result = await client.call('new', { name: 'shop', profile: 'web-business', directory: 'apps' });
    expect(result.isError).toBe(false);
    expect(existsSync(path.join(root, 'apps', 'shop', 'package.json'))).toBe(true);
    await client.close();
  }, 60_000);

  it.each([
    ['an invalid name', { name: '../escape', profile: 'web-business' }, 'INVALID_APP_NAME'],
    ['an unknown profile', { name: 'acme', profile: 'mobile' }, 'UNKNOWN_PROFILE'],
    ['a name the CLI reads as an option', { name: '-acme', profile: 'web-business' }, 'USAGE'],
  ])('passes the CLI error for %s through unchanged and writes nothing', async (_what, args, code) => {
    const client = await ready();
    const before = readdirSync(root).sort();
    const result = await client.call('new', args);
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ ok: false, command: 'new', error: { code } });
    if (code === 'INVALID_APP_NAME') expect(typeof result.structuredContent.error.rule).toBe('string');
    expect(readdirSync(root).sort()).toEqual(before);
    const { tools } = (await client.request('tools/list')).result;
    expect(check(tools.find((t: { name: string }) => t.name === 'new').outputSchema, result.structuredContent)).toEqual([]);
    await client.close();
  }, 60_000);

  it('passes TARGET_NOT_EMPTY through for a folder that exists and is not empty', async () => {
    const client = await ready({ fromCopy: true });
    mkdirSync(path.join(root, 'taken'), { recursive: true });
    writeFileSync(path.join(root, 'taken', 'keep.txt'), 'x');
    const result = await client.call('new', { name: 'taken', profile: 'web-business' });
    expect(result.structuredContent).toMatchObject({ ok: false, command: 'new', error: { code: 'TARGET_NOT_EMPTY' } });
    expect(readdirSync(path.join(root, 'taken'))).toEqual(['keep.txt']);
    await client.close();
  }, 60_000);

  it('refuses a directory outside the workspace roots before starting the CLI (SC-004)', async () => {
    const client = await ready({ fromCopy: true });
    const result = await client.call('new', { name: 'acme', profile: 'web-business', directory: outside });
    expect(result.structuredContent).toMatchObject({ ok: false, command: 'new', error: { code: 'OUTSIDE_ROOTS' } });
    expect(empty(outside)).toBe(true);
    await client.close();
  }, 60_000);

  it('refuses missing or extra arguments with INVALID_ARGUMENTS', async () => {
    const client = await ready();
    expect((await client.call('new', { profile: 'web-business' })).structuredContent.error.code).toBe('INVALID_ARGUMENTS');
    expect((await client.call('new', { name: 'a', profile: 'web-business', force: 'yes' })).structuredContent.error.code).toBe('INVALID_ARGUMENTS');
    await client.close();
  });
});
