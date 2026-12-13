import path from 'node:path';
import { readJson } from '../io.ts';
import { benchPath } from '../paths.ts';
import { runAsAgent } from '../isolation.ts';
import { AgentConfig, type Agent } from '../schemas.ts';
import { claudeCode } from './claude-code.ts';
import { codex } from './codex.ts';
import type { AgentAdapter } from './types.ts';

export const adapters: Record<Agent, AgentAdapter> = { 'claude-code': claudeCode, codex };

export const loadAgentConfig = (agent: Agent, configDir = benchPath('config')): AgentConfig =>
  readJson(path.join(configDir, 'agents', `${agent}.json`), AgentConfig);

/** Version the CLI reports right now, as the agent user runs it (never trust the config alone). */
export async function observedVersion(config: AgentConfig): Promise<string> {
  const r = await runAsAgent(config, config.command, config.versionArgs);
  if (r.code !== 0) throw new Error(`${config.agent} --version failed as ${config.user}: ${r.stderr.trim()}`);
  return r.stdout.trim().split('\n')[0] ?? '';
}
