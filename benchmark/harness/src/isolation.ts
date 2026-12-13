// Agents run as their own Linux user so they cannot read the benchmark kit, the operator's files, or
// the other agent's work (research R2, analysis H1). One-time setup: scripts/setup-isolation.sh.
import { agentRoot, BENCH_ROOT, operatorHome } from './paths.ts';
import { run, type ProcOptions } from './proc.ts';
import { AGENTS, type AgentConfig } from './schemas.ts';

export interface Invocation {
  command: string;
  args: string[];
  env: NodeJS.ProcessEnv;
}

/**
 * `sudo -n -H -u <user> --preserve-env=<names> -- bash -c 'umask 002; exec "$@"' bench-agent <cmd> <args>`.
 * Only the named variables cross the user boundary; umask 002 keeps agent files group-writable so the
 * harness (a member of the agent's group) can snapshot, check and correct the workspace.
 */
export function agentInvocation(
  config: AgentConfig,
  command: string,
  args: readonly string[],
  extraEnv: Record<string, string> = {},
  baseEnv: NodeJS.ProcessEnv = process.env,
): Invocation {
  const env: NodeJS.ProcessEnv = { ...baseEnv, ...config.env, ...extraEnv };
  const names = [...new Set([...Object.keys(config.env), ...Object.keys(extraEnv), ...config.secretEnv])]
    .filter((name) => env[name] !== undefined)
    .sort();
  const sudo = ['-n', '-H', '-u', config.user];
  if (names.length) sudo.push(`--preserve-env=${names.join(',')}`);
  return {
    command: 'sudo',
    args: [...sudo, '--', 'bash', '-c', 'umask 002; exec "$@"', 'bench-agent', command, ...args],
    env,
  };
}

export const runAsAgent = (config: AgentConfig, command: string, args: readonly string[], opts: ProcOptions = {}) => {
  const inv = agentInvocation(config, command, args);
  return run(inv.command, inv.args, { ...opts, env: inv.env });
};

/** Paths the agent user must NOT be able to read or traverse. */
export function sensitivePaths(config: AgentConfig): string[] {
  return [
    BENCH_ROOT,
    `${BENCH_ROOT}/tasks/_support/app.ts`,
    '/mnt/c',
    operatorHome(),
    ...AGENTS.filter((a) => a !== config.agent).map(agentRoot),
  ];
}

/** Empty list = isolated. `bench run` refuses to start otherwise. */
export async function isolationProblems(config: AgentConfig): Promise<string[]> {
  const whoami = await runAsAgent(config, 'whoami', []).catch(() => null);
  if (!whoami || whoami.code !== 0 || whoami.stdout.trim() !== config.user) {
    return [`cannot run commands as ${config.user} via "sudo -n" (run scripts/setup-isolation.sh)`];
  }
  const problems: string[] = [];
  for (const p of sensitivePaths(config)) {
    const probe = await runAsAgent(config, 'test', ['-r', p, '-o', '-x', p]);
    if (probe.code === 0) problems.push(`${config.user} can read or traverse ${p}`);
  }
  const own = await runAsAgent(config, 'test', ['-w', agentRoot(config.agent)]);
  if (own.code !== 0) problems.push(`${config.user} cannot write its work root ${agentRoot(config.agent)}`);
  return problems;
}
