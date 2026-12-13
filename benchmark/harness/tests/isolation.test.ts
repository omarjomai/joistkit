import { describe, expect, it } from 'vitest';
import { agentInvocation, sensitivePaths } from '../src/isolation.ts';
import { BENCH_ROOT, agentRoot } from '../src/paths.ts';
import { agentConfig } from './helpers.ts';

describe('agent isolation (research R2)', () => {
  it('runs the agent as its own user and passes only named variables', () => {
    const config = { ...agentConfig('codex'), user: 'bench-codex', env: { DISABLE_X: '1' }, secretEnv: ['OPENAI_API_KEY', 'UNSET_KEY'] };
    const inv = agentInvocation(config, 'codex', ['exec', '--json'], { CODEX_HOME: '/srv/bench-work/codex/home' }, { PATH: '/usr/bin', OPENAI_API_KEY: 'sk-x', OTHER_SECRET: 'y' });
    expect(inv.command).toBe('sudo');
    expect(inv.args).toEqual([
      '-n', '-H', '-u', 'bench-codex',
      '--preserve-env=CODEX_HOME,DISABLE_X,OPENAI_API_KEY',
      '--', 'bash', '-c', 'umask 002; exec "$@"', 'bench-agent', 'codex', 'exec', '--json',
    ]);
    expect(inv.env.OPENAI_API_KEY).toBe('sk-x');
    expect(inv.args.join(' ')).not.toContain('sk-x');
    expect(inv.args.join(' ')).not.toContain('OTHER_SECRET');
  });

  it('probes the kit, the Windows drives, the operator home and the other agent', () => {
    const paths = sensitivePaths(agentConfig('claude-code'));
    expect(paths).toContain(BENCH_ROOT);
    expect(paths).toContain('/mnt/c');
    expect(paths).toContain(agentRoot('codex'));
    expect(paths).not.toContain(agentRoot('claude-code'));
  });
});
