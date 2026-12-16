// T021: `read_report` and the report resources (specs/015-mcp-server/spec.md User Story 2;
// contracts/tools.md, contracts/resources.md). The reports are written by the real CLI on stub apps.
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { run } from '../../cli/src/main.ts';
import { entry, findingsReport, stub, stubAppWithList } from '../../cli/tests/verify-stub.ts';
import { TestClient } from './client.ts';
import { check } from './schema-check.ts';

const scratch = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'joist-mcp-report-')));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const root = path.join(scratch, 'work');
const passing = path.join(root, 'passing');
const failing = path.join(root, 'failing');
const none = path.join(root, 'none');
const outside = path.join(scratch, 'outside');
const json = (app: string) => path.join(app, '.joist/verify-report.json');
const md = (app: string) => path.join(app, '.joist/verify-report.md');

/** Writes the report with the CLI itself (a test helper; the server never imports the CLI). */
async function cliVerify(app: string) {
  await run(['verify', '--json'], { cwd: app, stdout: () => {}, stderr: () => {} });
}

beforeAll(async () => {
  stubAppWithList(passing, [entry('a', stub('--print', 'hello'))]);
  stubAppWithList(failing, [entry('boundaries', stub('--copy', 'failing.json', '--exit', '1'), { rules: ['7'], report: findingsReport })]);
  stubAppWithList(outside, [entry('a', stub())]);
  mkdirSync(none, { recursive: true });
  for (const app of [passing, failing, outside]) await cliVerify(app);
}, 60_000);

async function ready(roots: string[] = [root]) {
  const client = TestClient.inProcess({ cwd: root, roots });
  await client.initialize();
  return client;
}

describe('read_report (default read-only mode)', () => {
  it('returns the report as structured content, the summary and the Markdown report as text, fitting the output schema', async () => {
    const client = await ready();
    const result = await client.call('read_report', { app: 'passing' });
    expect(result.isError).toBe(false);
    expect(result.structuredContent).toEqual(JSON.parse(readFileSync(json(passing), 'utf8')));
    expect(result.content[0].text).toMatch(/^joist verify: passed\./);
    expect(result.content[1].text).toBe(readFileSync(md(passing), 'utf8'));
    expect(JSON.parse(result.content.at(-1).text)).toEqual(result.structuredContent);
    const { tools } = (await client.request('tools/list')).result;
    expect(check(tools.find((t: { name: string }) => t.name === 'read_report').outputSchema, result.structuredContent)).toEqual([]);
    await client.close();
  });

  it('is not an error for a failed report: reading worked, and the report says it failed', async () => {
    const client = await ready();
    const result = await client.call('read_report', { app: 'failing' });
    expect(result.isError).toBe(false);
    expect(result.structuredContent).toMatchObject({ ok: false, result: 'failed' });
    await client.close();
  });

  it('says NO_REPORT when there is none, and tells to run verify', async () => {
    const client = await ready();
    const result = await client.call('read_report', { app: 'none' });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ ok: false, command: 'read_report', error: { code: 'NO_REPORT' } });
    expect(result.structuredContent.error.message).toContain('verify');
    await client.close();
  });

  it('refuses a report of another schema without reinterpreting it, and an unreadable one as INTERNAL', async () => {
    const odd = path.join(root, 'odd');
    mkdirSync(path.join(odd, '.joist'), { recursive: true });
    writeFileSync(json(odd), JSON.stringify({ schema: 'joist-verify-report/2', ok: true }));
    const broken = path.join(root, 'broken');
    mkdirSync(path.join(broken, '.joist'), { recursive: true });
    writeFileSync(json(broken), '{"schema": ');
    const client = await ready();
    expect((await client.call('read_report', { app: 'odd' })).structuredContent.error.code).toBe('UNKNOWN_REPORT_SCHEMA');
    expect((await client.call('read_report', { app: 'broken' })).structuredContent.error.code).toBe('INTERNAL');
    await client.close();
  });

  it('says "not a pass" when the files changed during the run', async () => {
    const changed = path.join(root, 'changed');
    mkdirSync(path.join(changed, '.joist'), { recursive: true });
    const report = JSON.parse(readFileSync(json(passing), 'utf8'));
    report.fingerprint.unchangedDuringRun = false;
    writeFileSync(json(changed), JSON.stringify(report));
    const client = await ready();
    const result = await client.call('read_report', { app: 'changed' });
    expect(result.content[0].text).toContain('The files changed during the run, so this is not a pass.');
    await client.close();
  });

  it('refuses an app outside the workspace roots (SC-004)', async () => {
    const client = await ready();
    expect((await client.call('read_report', { app: outside })).structuredContent.error.code).toBe('OUTSIDE_ROOTS');
    expect((await client.call('read_report', { app: '../outside' })).structuredContent.error.code).toBe('OUTSIDE_ROOTS');
    await client.close();
  });
});

describe('report files that are links (FR-014, SC-004)', () => {
  it('refuses a report whose .joist folder leads outside the roots, in read_report and in the resources', async () => {
    const linked = path.join(root, 'linked');
    mkdirSync(linked, { recursive: true });
    // A repository can ship .joist as a link to any folder; a junction needs no extra rights on Windows.
    symlinkSync(path.join(outside, '.joist'), path.join(linked, '.joist'), process.platform === 'win32' ? 'junction' : 'dir');
    const client = await ready([root, linked]);
    const result = await client.call('read_report', { app: 'linked' });
    expect(result.structuredContent).toMatchObject({ ok: false, command: 'read_report', error: { code: 'OUTSIDE_ROOTS' } });
    expect(JSON.stringify(result)).not.toContain(JSON.parse(readFileSync(json(outside), 'utf8')).fingerprint.sha256);
    const { resources } = (await client.request('resources/list')).result;
    expect(resources).toEqual([]);
    expect((await client.request('resources/read', { uri: pathToFileURL(json(linked)).href })).error?.code).toBe(-32002);
    await client.close();
  });
});

describe('the report resources', () => {
  it('lists the two report files of each root that has them, and reads them back unchanged', async () => {
    const client = await ready([passing, none]);
    const { resources } = (await client.request('resources/list')).result;
    expect(resources).toEqual([
      { uri: pathToFileURL(json(passing)).href, name: 'verify-report.json', title: 'Verify report of passing (JSON)', mimeType: 'application/json' },
      { uri: pathToFileURL(md(passing)).href, name: 'verify-report.md', title: 'Verify report of passing', mimeType: 'text/markdown' },
    ]);
    for (const resource of resources) {
      const read = (await client.request('resources/read', { uri: resource.uri })).result;
      const file = resource.mimeType === 'application/json' ? json(passing) : md(passing);
      expect(read).toEqual({ contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: readFileSync(file, 'utf8') }] });
    }
    await client.close();
  });

  it('refuses any other address with -32002: another file, a report outside the roots, a missing report', async () => {
    const client = await ready([passing, none]);
    for (const file of [path.join(passing, 'package.json'), json(outside), json(none), json(failing)]) {
      const r = await client.request('resources/read', { uri: pathToFileURL(file).href });
      expect(r.error?.code).toBe(-32002);
    }
    expect((await client.request('resources/read', { uri: 'https://example.com/x' })).error?.code).toBe(-32002);
    await client.close();
  });
});
