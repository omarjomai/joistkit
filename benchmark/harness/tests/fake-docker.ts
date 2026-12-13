// A stand-in for Docker Compose, Mailpit and Playwright behind harness/src/proc.ts, so the acceptance
// runner and validate-task can be tested without Docker. git and tar still run for real.
import path from 'node:path';
import type { ProcOptions, ProcResult } from '../src/proc.ts';

export interface Call {
  cmd: string;
  args: string[];
  cwd?: string;
  env?: NodeJS.ProcessEnv;
}

/** What a Playwright run sees: which specs, which app tree is up, and that project's database. */
export interface SpecRun {
  specsDir: string;
  /** Tree whose stack is up for the run's compose project (cwd of the last `up`). */
  tree: string | undefined;
  /** Records in the project's database volume; survives `down`, not `down -v`. */
  volume: string[];
  env: NodeJS.ProcessEnv;
}

const ok = (stdout = ''): ProcResult => ({ code: 0, stdout, stderr: '', timedOut: false });
const fail = (): ProcResult => ({ code: 1, stdout: '', stderr: 'failed', timedOut: false });

export class FakeDocker {
  calls: Call[] = [];
  readonly upTree = new Map<string, string>();
  readonly volumes = new Map<string, string[]>();
  /**
   * Built app images, like Compose names them: `<project>-app` -> tree it was built from. A rebuild
   * in the same project moves the tag and leaves the older image untagged (`dangling`), which only
   * a `down --rmi local` before the rebuild avoids.
   */
  readonly images = new Map<string, string>();
  readonly dangling: string[] = [];
  /** Exit code of one Playwright run; may write to the volume or the state file. */
  playwright: (r: SpecRun) => number = () => 0;
  composeUpFails = (_dir: string): boolean => false;
  mailpitFails = false;

  private readonly real: (cmd: string, args: string[], opts?: ProcOptions) => Promise<ProcResult>;

  constructor(real: (cmd: string, args: string[], opts?: ProcOptions) => Promise<ProcResult>) {
    this.real = real;
  }

  readonly run = async (cmd: string, args: string[], opts: ProcOptions = {}): Promise<ProcResult> => {
    if (cmd === 'git' || cmd === 'tar') return this.real(cmd, args, opts);
    this.calls.push({ cmd, args: [...args], cwd: opts.cwd, env: opts.env });
    if (cmd === 'pnpm') return ok();
    if (cmd === 'semgrep') return ok('{"results":[]}');
    if (path.basename(cmd) === 'playwright') {
      const project = opts.env?.COMPOSE_PROJECT_NAME ?? '';
      const volume = this.volumes.get(project) ?? [];
      return this.playwright({ specsDir: args.at(-1)!, tree: this.upTree.get(project), volume, env: opts.env ?? {} }) === 0 ? ok() : fail();
    }
    if (cmd !== 'docker') throw new Error(`unexpected command ${cmd}`);
    if (args[0] === 'run') return this.mailpitFails ? fail() : ok('container-id');
    if (args[0] === 'rm') return ok();
    if (args[0] === 'compose') {
      const project = args[2]!;
      const sub = args.slice(3);
      if (sub[0] === 'down') {
        this.upTree.delete(project);
        if (sub.includes('-v')) this.volumes.delete(project);
        if (sub.join(' ').includes('--rmi local')) this.images.delete(`${project}-app`);
        return ok();
      }
      if (sub[0] === 'up') {
        if (this.composeUpFails(opts.cwd ?? '')) return fail();
        const tag = `${project}-app`;
        const previous = this.images.get(tag);
        if (previous !== undefined) this.dangling.push(`${tag} (${previous})`);
        this.images.set(tag, opts.cwd ?? '');
        this.upTree.set(project, opts.cwd ?? '');
        if (!this.volumes.has(project)) this.volumes.set(project, []);
        return ok();
      }
      return ok(); // ps, logs
    }
    throw new Error(`unexpected docker ${args.join(' ')}`);
  };

  /** Built images still on the host, tagged or not. */
  leftoverImages(): string[] {
    return [...[...this.images].map(([tag, tree]) => `${tag} (${tree})`), ...this.dangling];
  }

  /** One readable line per call, e.g. `compose up -d --build @start`. */
  summary(names: Record<string, string> = {}): string[] {
    const label = (dir?: string) => (dir === undefined ? '' : ` @${names[dir] ?? dir}`);
    return this.calls.map((c) => {
      if (c.cmd === 'docker' && c.args[0] === 'compose') return `compose ${c.args.slice(3).join(' ')}${label(c.cwd)}`;
      if (path.basename(c.cmd) === 'playwright') return `playwright ${names[c.args.at(-1)!] ?? c.args.at(-1)}`;
      return `${path.basename(c.cmd)} ${c.args.join(' ')}`;
    });
  }
}
