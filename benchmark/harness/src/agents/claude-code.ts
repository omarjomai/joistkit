// Claude Code headless adapter: print mode with stream-json output (research R3, R5).
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { NormalizedTranscript, ToolCall, Usage } from '../schemas.ts';
import { launchAgent, type Envelope } from './launch.ts';
import type { AgentAdapter, InvokeOptions, InvokeResult } from './types.ts';

export const RAW_FILE = 'transcript.raw.jsonl';

export const claudeCode: AgentAdapter = {
  async invoke(opts: InvokeOptions): Promise<InvokeResult> {
    const { exitCode, timedOut, sessionId } = await launchAgent(opts, RAW_FILE, (data) => {
      const sid = (data as { session_id?: unknown } | null)?.session_id;
      return typeof sid === 'string' ? sid : undefined;
    });
    return { exitCode, timedOut, sessionId };
  },

  normalize(evidenceDir: string): NormalizedTranscript {
    return normalizeClaudeStream(readRaw(evidenceDir));
  },
};

function readRaw(evidenceDir: string): Envelope[] {
  const file = path.join(evidenceDir, RAW_FILE);
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as Envelope);
}

interface ContentBlock {
  type?: string;
  name?: string;
  input?: Record<string, unknown>;
}

interface StreamMessage {
  type?: string;
  session_id?: string;
  message?: {
    id?: string;
    model?: string;
    content?: ContentBlock[];
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_read_input_tokens?: number;
      cache_creation_input_tokens?: number;
    };
  };
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

export function toolCallFromClaude(at: string, name: string, input: Record<string, unknown>): ToolCall {
  const filePath = str(input.file_path) || str(input.notebook_path) || undefined;
  switch (name) {
    case 'Write': {
      const content = str(input.content);
      return { at, kind: 'write', path: filePath, inputText: content, removedText: '', addedText: content };
    }
    case 'Edit':
      return { at, kind: 'edit', path: filePath, inputText: str(input.new_string), removedText: str(input.old_string), addedText: str(input.new_string) };
    case 'MultiEdit': {
      const edits = Array.isArray(input.edits) ? (input.edits as Record<string, unknown>[]) : [];
      const added = edits.map((e) => str(e.new_string)).join('\n');
      return { at, kind: 'edit', path: filePath, inputText: added, removedText: edits.map((e) => str(e.old_string)).join('\n'), addedText: added };
    }
    case 'Bash':
      return { at, kind: 'shell', inputText: str(input.command), removedText: '', addedText: '' };
    case 'Read':
    case 'Grep':
    case 'Glob':
    case 'LS':
      return { at, kind: 'read', path: filePath, inputText: '', removedText: '', addedText: '' };
    default:
      return { at, kind: 'other', inputText: '', removedText: '', addedText: '' };
  }
}

export function normalizeClaudeStream(envelopes: readonly Envelope[]): NormalizedTranscript {
  const toolCalls: ToolCall[] = [];
  const usageById = new Map<string, Usage>();
  const anonymousUsage: Usage[] = [];
  let sessionId: string | null = null;

  for (const { at, data } of envelopes) {
    if (!data || typeof data !== 'object') continue;
    const msg = data as StreamMessage;
    if (typeof msg.session_id === 'string') sessionId = msg.session_id;
    if (msg.type !== 'assistant' || !msg.message) continue;
    for (const block of msg.message.content ?? []) {
      if (block.type === 'tool_use' && block.name) toolCalls.push(toolCallFromClaude(at, block.name, block.input ?? {}));
    }
    // stream-json repeats the same message once per content block: keep one (the latest) usage per id.
    const u = msg.message.usage;
    if (!u) continue;
    const entry: Usage = {
      at,
      model: msg.message.model ?? 'unknown',
      input: u.input_tokens ?? 0,
      output: u.output_tokens ?? 0,
      cacheRead: u.cache_read_input_tokens ?? 0,
      cacheWrite: u.cache_creation_input_tokens ?? 0,
    };
    const id = msg.message.id;
    if (id) usageById.set(id, usageById.has(id) ? { ...entry, at: usageById.get(id)!.at } : entry);
    else anonymousUsage.push(entry);
  }
  return { sessionId, toolCalls, usage: [...usageById.values(), ...anonymousUsage] };
}
