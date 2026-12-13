import type { AgentConfig, NormalizedTranscript } from '../schemas.ts';

export interface InvokeOptions {
  config: AgentConfig;
  workspace: string;
  evidenceDir: string;
  timeoutMs: number;
  /** Fresh launch: the fixed prompt. Resume: the correction or continue message. */
  text: string;
  /** Present when resuming an existing session. */
  sessionId?: string;
}

export interface InvokeResult {
  exitCode: number;
  timedOut: boolean;
  sessionId: string | null;
}

export interface AgentAdapter {
  invoke(opts: InvokeOptions): Promise<InvokeResult>;
  /** Reads ONLY the raw transcript files in `evidenceDir` (metrics must be recomputable from evidence). */
  normalize(evidenceDir: string): NormalizedTranscript;
}

/** Fixed launch prompt (research R3); identical for both agents and both conditions. */
export const LAUNCH_PROMPT = 'Implement the task in TASK.md using the stack in STACK.md. Report done when finished.';

export function fillArgs(template: readonly string[], values: Record<string, string>): string[] {
  return template.map((arg) => arg.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? `{${key}}`));
}
