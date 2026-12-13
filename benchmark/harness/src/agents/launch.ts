// Shared launch path for every agent adapter: fills the args template, runs the CLI as the agent
// user with its isolated config home, and records each stdout line (redacted) as raw evidence.
import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { agentInvocation } from '../isolation.ts';
import { agentHome } from '../paths.ts';
import { run } from '../proc.ts';
import { redact } from '../redact.ts';
import { fillArgs, type InvokeOptions, type InvokeResult } from './types.ts';

/** One raw evidence line: the parsed JSON event, or the text line when it is not JSON. */
export interface Envelope {
  at: string;
  data: unknown;
}

export interface LaunchResult extends InvokeResult {
  home: string;
}

export async function launchAgent(
  opts: InvokeOptions,
  rawFileName: string,
  sessionIdOf: (data: unknown) => string | undefined,
): Promise<LaunchResult> {
  const { config } = opts;
  const values = { prompt: opts.text, message: opts.text, model: config.model, sessionId: opts.sessionId ?? '', workspace: opts.workspace };
  const args = fillArgs(opts.sessionId ? config.resumeArgs : config.launchArgs, values);
  const home = agentHome(config.agent);
  mkdirSync(home, { recursive: true });
  mkdirSync(opts.evidenceDir, { recursive: true });
  const rawFile = path.join(opts.evidenceDir, rawFileName);
  let sessionId: string | null = opts.sessionId ?? null;

  const inv = agentInvocation(config, config.command, args, { [config.configHomeEnv]: home });
  const result = await run(inv.command, inv.args, {
    cwd: opts.workspace,
    env: inv.env,
    timeoutMs: opts.timeoutMs,
    onLine: (line) => {
      let data: unknown = line;
      try {
        data = JSON.parse(line);
      } catch {
        // keep non-JSON lines as strings
      }
      sessionId = sessionIdOf(data) ?? sessionId;
      const envelope: Envelope = { at: new Date().toISOString(), data };
      appendFileSync(rawFile, `${redact(JSON.stringify(envelope), config.secretEnv)}\n`);
    },
  });
  return { exitCode: result.code, timedOut: result.timedOut, sessionId, home };
}
