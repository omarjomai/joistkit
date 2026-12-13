// Codex CLI adapter: `codex exec --json`; full tool inputs come from the session rollout files in
// CODEX_HOME/sessions, which are copied into evidence after each invocation (research R3, R5).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { redact } from '../redact.ts';
import type { NormalizedTranscript, ToolCall, Usage } from '../schemas.ts';
import { launchAgent } from './launch.ts';
import type { AgentAdapter, InvokeOptions, InvokeResult } from './types.ts';

export const EVENTS_FILE = 'codex-events.jsonl';
export const SESSIONS_DIR = 'codex-sessions';

export const codex: AgentAdapter = {
  async invoke(opts: InvokeOptions): Promise<InvokeResult> {
    const { exitCode, timedOut, sessionId, home } = await launchAgent(opts, EVENTS_FILE, (data) => {
      const event = data as { type?: string; thread_id?: string } | null;
      return event?.type === 'thread.started' ? event.thread_id : undefined;
    });
    if (sessionId) copyRollouts(path.join(home, 'sessions'), sessionId, path.join(opts.evidenceDir, SESSIONS_DIR), opts.config.secretEnv);
    return { exitCode, timedOut, sessionId };
  },

  normalize(evidenceDir: string): NormalizedTranscript {
    const dir = path.join(evidenceDir, SESSIONS_DIR);
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort() : [];
    return normalizeCodexRollouts(files.map((f) => readFileSync(path.join(dir, f), 'utf8')));
  },
};

function copyRollouts(sessionsRoot: string, sessionId: string, target: string, secretEnv: readonly string[]): void {
  if (!existsSync(sessionsRoot)) return;
  mkdirSync(target, { recursive: true });
  for (const file of walk(sessionsRoot)) {
    if (!path.basename(file).includes(sessionId)) continue;
    writeFileSync(path.join(target, path.basename(file)), redact(readFileSync(file, 'utf8'), secretEnv));
  }
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)],
  );
}

/** Splits an apply_patch envelope into one ToolCall per file. */
export function parseApplyPatch(at: string, patch: string): ToolCall[] {
  const calls: ToolCall[] = [];
  let current: { path: string; added: string[]; removed: string[] } | null = null;
  const flush = (): void => {
    if (current) {
      calls.push({
        at,
        kind: 'patch',
        path: current.path,
        inputText: patch,
        removedText: current.removed.join('\n'),
        addedText: current.added.join('\n'),
      });
    }
  };
  for (const line of patch.split(/\r?\n/)) {
    const header = /^\*\*\* (Add|Update|Delete) File: (.+)$/.exec(line);
    if (header) {
      flush();
      current = { path: header[2]!.trim(), added: [], removed: [] };
    } else if (!current || line.startsWith('*** ') || line.startsWith('@@')) continue;
    else if (line.startsWith('+')) current.added.push(line.slice(1));
    else if (line.startsWith('-')) current.removed.push(line.slice(1));
  }
  flush();
  return calls;
}

interface RolloutLine {
  timestamp?: string;
  type?: string;
  payload?: Record<string, unknown>;
}

function commandText(command: unknown): string {
  if (Array.isArray(command)) return String(command[command.length - 1] ?? '');
  return typeof command === 'string' ? command : '';
}

function parseArgsJson(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'string') return (raw as Record<string, unknown>) ?? {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return { input: raw };
  }
}

interface TokenTotals {
  input_tokens?: number;
  cached_input_tokens?: number;
  output_tokens?: number;
}

export function normalizeCodexRollouts(files: readonly string[]): NormalizedTranscript {
  const toolCalls: ToolCall[] = [];
  const usage: Usage[] = [];
  let sessionId: string | null = null;

  for (const text of files) {
    let model = 'unknown';
    const totals: { last: TokenTotals | null; at: string } = { last: null, at: '' };
    for (const raw of text.split('\n')) {
      if (!raw.trim()) continue;
      const line = JSON.parse(raw) as RolloutLine;
      const at = line.timestamp ?? '';
      const p = line.payload ?? {};
      if (line.type === 'session_meta' && typeof p.id === 'string') sessionId = p.id;
      if (line.type === 'turn_context' && typeof p.model === 'string') model = p.model;
      if (line.type === 'event_msg' && p.type === 'token_count') {
        const info = p.info as { total_token_usage?: TokenTotals } | null | undefined;
        if (info?.total_token_usage) {
          totals.last = info.total_token_usage;
          totals.at = at;
        }
      }
      if (line.type !== 'response_item') continue;
      const name = typeof p.name === 'string' ? p.name : '';
      if (p.type === 'custom_tool_call' && name === 'apply_patch') toolCalls.push(...parseApplyPatch(at, String(p.input ?? '')));
      else if (p.type === 'function_call' && name === 'apply_patch') toolCalls.push(...parseApplyPatch(at, String(parseArgsJson(p.arguments).input ?? '')));
      else if (p.type === 'function_call' && (name === 'shell' || name === 'shell_command' || name === 'exec_command')) {
        const a = parseArgsJson(p.arguments);
        const cmd = commandText(a.command ?? a.cmd);
        // apply_patch can also arrive as a shell heredoc
        if (cmd.includes('*** Begin Patch')) toolCalls.push(...parseApplyPatch(at, cmd));
        else toolCalls.push({ at, kind: 'shell', inputText: cmd, removedText: '', addedText: '' });
      } else if (p.type === 'local_shell_call') {
        const action = (p.action ?? {}) as { command?: unknown };
        toolCalls.push({ at, kind: 'shell', inputText: commandText(action.command), removedText: '', addedText: '' });
      } else if (p.type === 'function_call' || p.type === 'custom_tool_call') {
        toolCalls.push({ at, kind: 'other', inputText: '', removedText: '', addedText: '' });
      }
    }
    // token_count totals are cumulative per session file: take the final total once.
    const last = totals.last;
    if (last) {
      const cached = last.cached_input_tokens ?? 0;
      usage.push({
        at: totals.at,
        model,
        input: Math.max(0, (last.input_tokens ?? 0) - cached),
        output: last.output_tokens ?? 0,
        cacheRead: cached,
        cacheWrite: 0,
      });
    }
  }
  return { sessionId, toolCalls, usage };
}
