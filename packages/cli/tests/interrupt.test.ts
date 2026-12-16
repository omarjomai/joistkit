// Spec 015 T015: the CLI's interrupt channel (specs/015-mcp-server/contracts/cli-interrupt.md). A
// wrapper that starts the CLI with an IPC channel can interrupt `verify` by sending "interrupt" or
// by closing the channel, the same way on every system. The apps are stubs (verify-stub.ts).
import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { entry, gone, stub, stubAppWithList } from './verify-stub.ts';

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url));
const scratch = mkdtempSync(path.join(tmpdir(), 'joist-cli-interrupt-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;

/** Starts `joist verify --json` with an IPC channel; resolves on exit and the end of its output (not 'close', research R4). */
function start(root: string): { child: ChildProcess; done: Promise<{ code: number | null; stdout: string }> } {
  const child = spawn(process.execPath, [MAIN, 'verify', '--json'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let stdout = '';
  child.stdout?.on('data', (d: Buffer) => (stdout += d.toString('utf8')));
  const ended = new Promise((resolve) => child.stdout?.on('end', resolve));
  const exited = new Promise<number | null>((resolve) => child.on('exit', resolve));
  return { child, done: Promise.all([exited, ended]).then(([code]) => ({ code, stdout })) };
}

const slowApp = () =>
  stubAppWithList(path.join(scratch, `app-${++n}`), [
    entry('slow', stub('--child', 'child.pid', '--sleep', '60000')),
    entry('never', stub('--mark', 'never.mark')),
    entry('down', stub('--mark', 'down.mark'), { always: true }),
  ]);

async function waitFor(file: string) {
  const started = Date.now();
  while (!existsSync(file) && Date.now() - started < 20_000) await new Promise((r) => setTimeout(r, 50));
}

describe('the interrupt channel', () => {
  it.each(['message', 'disconnect'])('interrupts verify on the %s, like Ctrl-C: exit 5, INTERRUPTED, no report, cleanup ran, no child left', async (how) => {
    const root = slowApp();
    const { child, done } = start(root);
    await waitFor(path.join(root, 'child.pid'));
    if (how === 'message') child.send('interrupt');
    else child.disconnect();
    const r = await done;
    expect(r.code).toBe(5);
    expect(r.stdout.trimEnd().split('\n')).toHaveLength(1);
    expect(JSON.parse(r.stdout)).toMatchObject({ ok: false, command: 'verify', error: { code: 'INTERRUPTED' } });
    expect(existsSync(path.join(root, '.joist/verify-report.json'))).toBe(false);
    expect(existsSync(path.join(root, 'never.mark'))).toBe(false);
    expect(existsSync(path.join(root, 'down.mark'))).toBe(true);
    expect(await gone(Number(readFileSync(path.join(root, 'child.pid'), 'utf8')))).toBe(true);
  }, 60_000);

  it('does not keep a run alive: with a channel and no message, verify ends normally', async () => {
    const root = stubAppWithList(path.join(scratch, `app-${++n}`), [entry('a', stub('--print', 'hello'))]);
    const { child, done } = start(root);
    child.send('something else'); // ignored
    const r = await done;
    expect(r.code).toBe(0);
    expect(JSON.parse(r.stdout)).toMatchObject({ ok: true, command: 'verify' });
  }, 60_000);
});
