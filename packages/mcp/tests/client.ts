// T004: the in-repository test MCP client (spec 015, research R10). It speaks JSON-RPC lines over a
// pair of streams, either to a server started in this process or to `main.ts` as a child process,
// and answers the server's `roots/list` with the roots it was given.
import { type ChildProcess, spawn } from 'node:child_process';
import { PassThrough, type Readable, type Writable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startServer } from '../src/server.ts';

export type Message = { jsonrpc: '2.0'; id?: string | number | null; method?: string; params?: any; result?: any; error?: { code: number; message: string; data?: unknown } };

export interface ClientOptions {
  /** The server's start folder. */
  cwd: string;
  allowWrites?: boolean;
  /** Another CLI entry, for the fake CLI (in-process servers only). */
  cliMain?: string;
  /** Folders to answer `roots/list` with; `null` declares no roots capability. */
  roots?: string[] | null;
}

export const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url));

export class TestClient {
  readonly notifications: Message[] = [];
  /** Every line the server wrote, in order. */
  readonly lines: string[] = [];
  readonly responses = new Map<string | number, Message>();
  stderr = '';
  roots: string[] | null;
  rootRequests = 0;
  private next = 1;
  private waiting = new Map<string | number, (m: Message) => void>();
  private buffer = '';
  private readonly input: Writable;
  private readonly done: Promise<unknown>;
  readonly child: ChildProcess | undefined;

  private constructor(input: Writable, output: Readable, done: Promise<unknown>, roots: string[] | null, child?: ChildProcess) {
    this.input = input;
    this.done = done;
    this.roots = roots;
    this.child = child;
    output.setEncoding('utf8');
    output.on('data', (chunk: string) => {
      this.buffer += chunk;
      for (let i = this.buffer.indexOf('\n'); i >= 0; i = this.buffer.indexOf('\n')) {
        const line = this.buffer.slice(0, i);
        this.buffer = this.buffer.slice(i + 1);
        if (line !== '') this.receive(line);
      }
    });
  }

  /** A server in this process, talking over in-memory streams. */
  static inProcess(options: ClientOptions): TestClient {
    const toServer = new PassThrough();
    const fromServer = new PassThrough();
    let client: TestClient | undefined;
    const server = startServer({
      input: toServer,
      output: fromServer,
      cwd: options.cwd,
      allowWrites: options.allowWrites ?? false,
      log: (text) => {
        if (client) client.stderr += text;
      },
      ...(options.cliMain === undefined ? {} : { cliMain: options.cliMain }),
    });
    client = new TestClient(toServer, fromServer, server.closed, options.roots === undefined ? [options.cwd] : options.roots);
    return client;
  }

  /** `main.ts` as a child process over real standard input and output. */
  static child(options: ClientOptions & { args?: string[] }): TestClient {
    const child = spawn(process.execPath, [MAIN, ...(options.args ?? [])], { cwd: options.cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    const exited = new Promise<number | null>((resolve) => child.on('exit', (code) => resolve(code)));
    const client = new TestClient(child.stdin, child.stdout, exited, options.roots === undefined ? [options.cwd] : options.roots, child);
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (s: string) => (client.stderr += s));
    return client;
  }

  private receive(line: string): void {
    this.lines.push(line);
    const message = JSON.parse(line) as Message;
    if (message.method !== undefined && message.id !== undefined) {
      // A request from the server.
      if (message.method === 'roots/list') {
        this.rootRequests++;
        this.write({ jsonrpc: '2.0', id: message.id, result: { roots: (this.roots ?? []).map((root, i) => ({ uri: pathToFileURL(root).href, name: `root ${i}` })) } });
      } else this.write({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'not supported by the test client' } });
      return;
    }
    if (message.method !== undefined) {
      this.notifications.push(message);
      return;
    }
    if (message.id !== undefined && message.id !== null) {
      this.responses.set(message.id, message);
      this.waiting.get(message.id)?.(message);
      this.waiting.delete(message.id);
    } else this.responses.set('null', message);
  }

  write(message: unknown): void {
    this.input.write(`${JSON.stringify(message)}\n`);
  }

  sendRaw(line: string): void {
    this.input.write(`${line}\n`);
  }

  /** Sends a request and returns its id and the promise of its response. */
  start(method: string, params?: unknown): { id: number; response: Promise<Message> } {
    const id = this.next++;
    const response = new Promise<Message>((resolve) => this.waiting.set(id, resolve));
    this.write({ jsonrpc: '2.0', id, method, ...(params === undefined ? {} : { params }) });
    return { id, response };
  }

  request(method: string, params?: unknown): Promise<Message> {
    return this.start(method, params).response;
  }

  notify(method: string, params?: unknown): void {
    this.write({ jsonrpc: '2.0', method, ...(params === undefined ? {} : { params }) });
  }

  async initialize(protocolVersion = '2025-11-25'): Promise<any> {
    const capabilities = this.roots === null ? {} : { roots: { listChanged: true } };
    const r = await this.request('initialize', { protocolVersion, capabilities, clientInfo: { name: 'joist-test-client', version: '0' } });
    this.notify('notifications/initialized');
    return r.result;
  }

  /** Calls a tool and returns the tool result (or throws on a protocol error). */
  async call(name: string, args: Record<string, unknown> = {}, progressToken?: string | number): Promise<any> {
    const r = await this.request('tools/call', { name, arguments: args, ...(progressToken === undefined ? {} : { _meta: { progressToken } }) });
    if (r.error) throw new Error(`protocol error ${r.error.code}: ${r.error.message}`);
    return r.result;
  }

  /** Ends the server's input and waits until it has finished (and, for a child, exited). */
  async close(): Promise<unknown> {
    this.input.end();
    return this.done;
  }
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits until `check` is true (polling), up to `ms`. */
export async function until(check: () => boolean, ms = 20_000): Promise<boolean> {
  const started = Date.now();
  while (!check() && Date.now() - started < ms) await sleep(50);
  return check();
}
