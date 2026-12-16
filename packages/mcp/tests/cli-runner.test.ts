// T009: running the CLI as a child process (spec 015 FR-001 to FR-003, research R3 and R4), driven
// by the fake CLI so that every CLI error code can be produced on every platform (SC-001).
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { runCli, toolResult } from '../src/cli.ts';
import { until } from './client.ts';

const FAKE = fileURLToPath(new URL('./fake-cli.mjs', import.meta.url));
const scratch = mkdtempSync(path.join(tmpdir(), 'joist-mcp-cli-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function withEnv<T>(env: Record<string, string>, body: () => Promise<T>): Promise<T> {
  const saved = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  return body().finally(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}
const fake = (env: Record<string, string>, extra: Partial<Parameters<typeof runCli>[0]> = {}) =>
  withEnv(env, () => runCli({ command: 'verify', args: ['verify'], cwd: scratch, cliMain: FAKE, ...extra }));

// Every code of packages/cli/src/new.ts ErrorCode, with its exit status (cli-new.md, cli-verify.md).
const CODES: [string, number][] = [
  ['USAGE', 2],
  ['MISSING_PROFILE', 2],
  ['INVALID_APP_NAME', 3],
  ['UNKNOWN_PROFILE', 3],
  ['TARGET_NOT_EMPTY', 4],
  ['TARGET_NOT_WRITABLE', 4],
  ['NOT_A_TARGET', 4],
  ['TEMPLATE_TOO_OLD', 4],
  ['INVALID_CHECK_LIST', 4],
  ['INTERRUPTED', 5],
  ['INTERNAL', 1],
];

describe('the CLI result', () => {
  it('is the one JSON line the CLI printed, unchanged, with the exit status', async () => {
    const doc = { ok: true, command: 'profiles', profiles: ['web-business'] };
    const r = await fake({ FAKE_STDOUT: `${JSON.stringify(doc)}\n` });
    expect(r).toEqual({ exitCode: 0, doc });
    expect(toolResult(r.doc, ['x'])).toEqual({ content: [{ type: 'text', text: 'x' }, { type: 'text', text: JSON.stringify(doc) }], structuredContent: doc, isError: false });
  });

  it.each(CODES)('passes the CLI error %s through as a tool error with the same code and message', async (code, exit) => {
    const doc = { ok: false, command: 'new', error: { code, message: `message of ${code}`, ...(code === 'INVALID_APP_NAME' ? { rule: 'the rule' } : {}) } };
    const r = await fake({ FAKE_STDOUT: `${JSON.stringify(doc)}\n`, FAKE_EXIT: String(exit) });
    expect(r).toEqual({ exitCode: exit, doc });
    const result = toolResult(r.doc, []);
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toEqual(doc);
  });

  it.each([
    ['two lines', '{"ok":true}\n{"ok":true}\n'],
    ['no line', ''],
    ['text that is not JSON', 'Created acme/\n'],
    ['a JSON value that is not an object', '[1]\n'],
  ])('is INTERNAL when standard output holds %s, naming the exit status and the first line', async (_name, stdout) => {
    const r = await fake({ FAKE_STDOUT: stdout, FAKE_EXIT: '7' });
    expect(r.exitCode).toBe(7);
    expect(r.doc).toMatchObject({ ok: false, command: 'verify', error: { code: 'INTERNAL' } });
    const message = (r.doc as { error: { message: string } }).error.message;
    expect(message).toContain('exit 7');
    expect(message).toContain(JSON.stringify(stdout.split('\n')[0]));
  });
});

describe('the CLI process', () => {
  it('gets the arguments with --json, without a shell, in the given folder', async () => {
    const file = path.join(scratch, 'args.json');
    await fake({ FAKE_STDOUT: '{"ok":true}\n', FAKE_ARGS: file }, { args: ['new', 'a b', '--profile', 'web-business'] });
    const seen = JSON.parse(readFileSync(file, 'utf8')) as { args: string[]; cwd: string };
    expect(seen.args).toEqual(['new', 'a b', '--profile', 'web-business', '--json']);
    expect(path.resolve(seen.cwd).toLowerCase()).toBe(path.resolve(scratch).toLowerCase());
  });

  it('hands progress lines over without the bullet and keeps them out of the result', async () => {
    const lines: string[] = [];
    let logged = '';
    const r = await fake({ FAKE_STDOUT: '{"ok":true}\n', FAKE_PROGRESS: 'a: passed|b: failed' }, { onProgress: (line) => lines.push(line), log: (text) => (logged += text) });
    expect(lines).toEqual(['a: passed', 'b: failed']);
    expect(r.doc).toEqual({ ok: true });
    expect(logged).toContain('a diagnostic line that is not progress');
  });

  it('sends "interrupt" over the channel when aborted, and still returns what the CLI printed', async () => {
    const mark = path.join(scratch, 'interrupt.mark');
    const controller = new AbortController();
    const doc = { ok: false, command: 'verify', error: { code: 'INTERRUPTED', message: 'The run was interrupted; no report was written.' } };
    const running = fake({ FAKE_WAIT: 'interrupt', FAKE_MARK: mark, FAKE_STDOUT: `${JSON.stringify(doc)}\n`, FAKE_EXIT: '5' }, { signal: controller.signal });
    await until(() => false, 300);
    controller.abort();
    expect(await running).toEqual({ exitCode: 5, doc });
    expect(await until(() => existsSync(mark))).toBe(true);
  });
});
