// T016: the `verify` tool (specs/015-mcp-server/spec.md User Story 1; contracts/tools.md). The apps
// are the CLI's own stubs (packages/cli/tests/verify-stub.ts), so the real CLI runs them on every
// platform without Docker.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { entry, findingsReport, gone, stub, stubAppWithList } from '../../cli/tests/verify-stub.ts';
import { TestClient, until } from './client.ts';
import { check } from './schema-check.ts';

const scratch = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'joist-mcp-verify-')));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const root = path.join(scratch, 'work');
const outside = path.join(scratch, 'outside');
mkdirSync(root, { recursive: true });
let n = 0;
const REPORT = '.joist/verify-report.json';

const passingApp = () => stubAppWithList(path.join(root, `app-${++n}`), [entry('a', stub('--print', 'hello')), entry('b', stub('--copy', 'note.json'), { rules: ['10'], report: findingsReport })]);
const failingApp = () => stubAppWithList(path.join(root, `app-${++n}`), [entry('boundaries', stub('--copy', 'failing.json', '--exit', '1'), { rules: ['7'], report: findingsReport }), entry('after', stub())]);
const slowApp = () =>
  stubAppWithList(path.join(root, `app-${++n}`), [entry('slow', stub('--child', 'child.pid', '--sleep', '60000')), entry('down', stub('--mark', 'down.mark'), { always: true })]);
const rel = (app: string) => path.relative(root, app);
const readReport = (app: string) => JSON.parse(readFileSync(path.join(app, REPORT), 'utf8')) as Record<string, any>;

async function ready() {
  const client = TestClient.inProcess({ cwd: root, allowWrites: true });
  await client.initialize();
  return client;
}
async function outputSchema(client: TestClient) {
  const { tools } = (await client.request('tools/list')).result;
  return tools.find((t: { name: string }) => t.name === 'verify').outputSchema;
}
const withoutRun = ({ run: _run, ...rest }: Record<string, unknown>) => rest;

describe('verify', () => {
  it('returns the report of a passing app, equal to the file the CLI wrote, and fitting the output schema', async () => {
    const client = await ready();
    const app = passingApp();
    const result = await client.call('verify', { app: rel(app) });
    expect(result.isError).toBe(false);
    expect(result.structuredContent).toEqual(readReport(app));
    expect(result.structuredContent).toMatchObject({ schema: 'joist-verify-report/1', ok: true, result: 'passed' });
    expect(result.content[0].text).toMatch(/^joist verify: passed\. 2 passed, 0 failed, 0 could not run; \d+ not built yet; 0 findings\. Report: \.joist\/verify-report\.md$/);
    expect(JSON.parse(result.content.at(-1).text)).toEqual(result.structuredContent);
    expect(existsSync(path.join(app, '.joist/verify-report.md'))).toBe(true);
    expect(check(await outputSchema(client), result.structuredContent)).toEqual([]);
    await client.close();
  }, 60_000);

  it('marks a run with a failing check as an error that still carries the report and each finding', async () => {
    const client = await ready();
    const app = failingApp();
    const result = await client.call('verify', { app: rel(app) });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toEqual(readReport(app));
    expect(result.structuredContent.checks[0].findings[0]).toMatchObject({ rule: '7', file: 'apps/api/src/a.ts', line: 4, message: 'must not import the HTTP framework' });
    expect(check(await outputSchema(client), result.structuredContent)).toEqual([]);
    await client.close();
  }, 60_000);

  it('gives the same result outside the run section for two runs on unchanged files (FR-023)', async () => {
    const client = await ready();
    const app = passingApp();
    const first = await client.call('verify', { app: rel(app) });
    const second = await client.call('verify', { app: rel(app) });
    expect(withoutRun(second.structuredContent)).toEqual(withoutRun(first.structuredContent));
    await client.close();
  }, 60_000);

  it('says "not a pass" when the files changed during the run', async () => {
    const client = await ready();
    const app = stubAppWithList(path.join(root, `app-${++n}`), [entry('writes', stub('--mark', 'changed.txt'))]);
    const result = await client.call('verify', { app: rel(app) });
    expect(result.isError).toBe(true);
    expect(result.structuredContent.fingerprint.unchangedDuringRun).toBe(false);
    expect(result.content[0].text).toContain('The files changed during the run, so this is not a pass.');
    await client.close();
  }, 60_000);

  it('passes the CLI error of a folder that is not an app through unchanged', async () => {
    const client = await ready();
    const empty = path.join(root, `empty-${++n}`);
    mkdirSync(empty);
    const result = await client.call('verify', { app: rel(empty) });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ ok: false, command: 'verify', error: { code: 'NOT_A_TARGET' } });
    expect(check(await outputSchema(client), result.structuredContent)).toEqual([]);
    await client.close();
  }, 60_000);

  it('refuses an app outside the workspace roots before starting the CLI (SC-004)', async () => {
    const client = await ready();
    const app = stubAppWithList(path.join(outside, `app-${++n}`), [entry('a', stub('--mark', 'ran.mark'))]);
    const result = await client.call('verify', { app });
    expect(result.structuredContent).toMatchObject({ ok: false, command: 'verify', error: { code: 'OUTSIDE_ROOTS' } });
    expect(existsSync(path.join(app, 'ran.mark'))).toBe(false);
    expect(existsSync(path.join(app, '.joist'))).toBe(false);
    await client.close();
  }, 60_000);

  it('sends progress notifications with an increasing count when the client sent a token, and none without', async () => {
    const client = await ready();
    const app = passingApp();
    await client.call('verify', { app: rel(app) }, 'tok-1');
    const progress = client.notifications.filter((m) => m.method === 'notifications/progress').map((m) => m.params);
    expect(progress).toEqual([
      { progressToken: 'tok-1', progress: 1, message: 'a: passed' },
      { progressToken: 'tok-1', progress: 2, message: 'b: passed' },
    ]);
    await client.call('verify', { app: rel(app) });
    expect(client.notifications.filter((m) => m.method === 'notifications/progress')).toHaveLength(2);
    await client.close();
  }, 60_000);

  it('refuses a second verify while one runs (BUSY), and a cancel interrupts the first: no response, no report, no child left', async () => {
    const client = await ready();
    const app = slowApp();
    const first = client.start('tools/call', { name: 'verify', arguments: { app: rel(app) } });
    expect(await until(() => existsSync(path.join(app, 'child.pid')))).toBe(true);
    const second = await client.call('verify', { app: rel(passingApp()) });
    expect(second.structuredContent).toMatchObject({ ok: false, command: 'verify', error: { code: 'BUSY' } });
    client.notify('notifications/cancelled', { requestId: first.id, reason: 'test' });
    expect(await until(() => existsSync(path.join(app, 'down.mark')))).toBe(true);
    await client.close();
    expect(client.responses.has(first.id)).toBe(false);
    expect(existsSync(path.join(app, REPORT))).toBe(false);
    expect(await gone(Number(readFileSync(path.join(app, 'child.pid'), 'utf8')))).toBe(true);
  }, 60_000);

  it('interrupts a running verify when the client goes away (end of input)', async () => {
    const client = await ready();
    const app = slowApp();
    client.start('tools/call', { name: 'verify', arguments: { app: rel(app) } });
    expect(await until(() => existsSync(path.join(app, 'child.pid')))).toBe(true);
    await client.close();
    expect(existsSync(path.join(app, 'down.mark'))).toBe(true);
    expect(existsSync(path.join(app, REPORT))).toBe(false);
    expect(await gone(Number(readFileSync(path.join(app, 'child.pid'), 'utf8')))).toBe(true);
  }, 60_000);
});
