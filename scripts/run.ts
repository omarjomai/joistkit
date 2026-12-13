import { execFileSync, type ExecFileSyncOptions } from 'node:child_process';

/** Runs a command and returns its stdout. On Windows, pnpm is a .cmd shim that needs a shell; the
 * command line is then passed as one quoted string. */
export function sh(cmd: string, args: string[], opts: ExecFileSyncOptions = {}): string {
  const shell = process.platform === 'win32' && cmd === 'pnpm';
  const out = execFileSync(shell ? [cmd, ...args.map((a) => `"${a}"`)].join(' ') : cmd, shell ? [] : args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    shell,
    ...opts,
  });
  return String(out);
}
