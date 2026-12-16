import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Runs the `joist` CLI of the same checkout as a child process (specs/015-mcp-server/research.md
// R3, R4; spec FR-001 to FR-003). The server never imports CLI logic: it starts the CLI with
// `--json`, reads exactly one JSON line from its standard output and passes it on unchanged.

/** The CLI of this checkout, found from the server's own file. */
export const CLI_MAIN = fileURLToPath(new URL('../../cli/src/main.ts', import.meta.url));

export type Doc = Record<string, unknown>;

export interface CliCall {
  /** The tool name, for the server's own INTERNAL document. */
  command: string;
  /** The CLI arguments; `--json` is added. */
  args: string[];
  cwd: string;
  cliMain?: string;
  /** Aborting sends "interrupt" over the IPC channel (contracts/cli-interrupt.md). */
  signal?: AbortSignal;
  /** One call per progress line (standard error lines starting with "• "), without the bullet. */
  onProgress?: (line: string) => void;
  /** Where the CLI's other standard error output goes. */
  log?: (text: string) => void;
}

export interface CliOutcome {
  exitCode: number | null;
  doc: Doc;
}

export interface ToolResult {
  content: { type: 'text'; text: string }[];
  structuredContent: Doc;
  isError: boolean;
}

export const errorDoc = (command: string, code: string, message: string): Doc => ({ ok: false, command, error: { code, message } });

/** A tool result: the texts, then the serialized document for clients that read text only. */
export function toolResult(doc: Doc, texts: string[], isError = doc.ok === false): ToolResult {
  return { content: [...texts, JSON.stringify(doc)].map((text) => ({ type: 'text' as const, text })), structuredContent: doc, isError };
}

const BULLET = '• ';

export function runCli(call: CliCall): Promise<CliOutcome> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [call.cliMain ?? CLI_MAIN, ...call.args, '--json'], { cwd: call.cwd, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    // Both pipes exist: stdio is ['ignore', 'pipe', 'pipe', 'ipc'].
    const out = child.stdout as NonNullable<typeof child.stdout>;
    const err = child.stderr as NonNullable<typeof child.stderr>;
    let stdout = '';
    let stderrRest = '';
    out.setEncoding('utf8');
    err.setEncoding('utf8');
    out.on('data', (chunk: string) => (stdout += chunk));
    err.on('data', (chunk: string) => {
      stderrRest += chunk;
      for (let i = stderrRest.indexOf('\n'); i >= 0; i = stderrRest.indexOf('\n')) {
        const line = stderrRest.slice(0, i).replace(/\r$/, '');
        stderrRest = stderrRest.slice(i + 1);
        if (line.startsWith(BULLET)) call.onProgress?.(line.slice(BULLET.length));
        else call.log?.(`${line}\n`);
      }
    });
    const interrupt = () => {
      if (child.connected) child.send('interrupt', () => {});
    };
    if (call.signal?.aborted) interrupt();
    call.signal?.addEventListener('abort', interrupt, { once: true });

    // Wait for the exit and the end of both output streams. Not 'close': after the channel is
    // disconnected, 'close' may not come (research R4).
    let exitCode: number | null = null;
    let pending = 3;
    let spawnError: Error | undefined;
    const settle = () => {
      if (--pending > 0) return;
      call.signal?.removeEventListener('abort', interrupt);
      if (stderrRest !== '') call.log?.(stderrRest);
      if (spawnError !== undefined) {
        resolve({ exitCode, doc: errorDoc(call.command, 'INTERNAL', `Could not start the joist CLI: ${spawnError.message}`) });
        return;
      }
      resolve({ exitCode, doc: parse(call.command, stdout, exitCode) });
    };
    out.on('end', settle);
    err.on('end', settle);
    child.on('exit', (code) => {
      exitCode = code;
      settle();
    });
    child.on('error', (failure) => {
      spawnError = failure;
      // 'exit' does not follow a failed start: settle now (a later stream end finds pending ≤ 0
      // and resolves the already settled promise again, which does nothing).
      if (child.pid === undefined) {
        pending = 1;
        settle();
      }
    });
  });
}

/** Exactly one JSON object on one line; anything else is the server's INTERNAL error. */
function parse(command: string, stdout: string, exitCode: number | null): Doc {
  const lines = stdout.split('\n');
  if (lines.length === 2 && lines[1] === '') {
    try {
      const value: unknown = JSON.parse(lines[0] as string);
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) return value as Doc;
    } catch {
      // reported below
    }
  }
  return errorDoc(command, 'INTERNAL', `The joist CLI did not print one JSON document (exit ${exitCode ?? 'none'}); its first line was ${JSON.stringify(lines[0] ?? '')}.`);
}
