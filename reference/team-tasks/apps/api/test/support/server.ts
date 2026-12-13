// The real server for the module tests (spec 006): the app root's modules, the real actor resolver
// and the session cookie, on a test database. Requests come from the app's own origin, as the
// browser's do; `call` keeps nothing between calls, so each test passes the cookie it holds.
import { createServer, type Database, type WorkerOptions } from '@joistkit/primitives';
import type { AddressInfo } from 'node:net';
import app from '../../src/app.js';
import { createActorResolver } from '../../src/members-roles/server/public.js';
import { roles } from '../../src/roles.js';

export const PUBLIC_URL = 'http://app.test';

export interface Answer {
  status: number;
  body: unknown;
  /** The Set-Cookie header, when the call set one. */
  setCookie: string | null;
  /** The session cookie as the next request sends it (`session=…`), when the call set one. */
  cookie: string | null;
}

export interface TestServer {
  /** Calls an operation by name: commands as POST with a JSON body, queries as GET. */
  call(name: string, input?: Record<string, unknown>, options?: { cookie?: string | null; origin?: string | null }): Promise<Answer>;
  close(): Promise<void>;
}

const QUERIES = new Set(['auth.me', 'members-roles.mine', 'organizations.get', 'members-roles.list', 'members-roles.get', 'invitations.list', 'invitations.get', 'invitations.preview', 'system.health']);

/** `worker`: run the job worker (for example `{ pollMs: 50, retryDelayMs: 50 }`); none by default. */
export async function startServer(db: Database, options: { worker?: WorkerOptions } = {}): Promise<TestServer> {
  const nest = await createServer(app, { db, worker: options.worker ?? false, logger: [], publicUrl: PUBLIC_URL, actorResolver: createActorResolver({ roles, db }) });
  await nest.listen(0, '127.0.0.1');
  const { port } = nest.getHttpServer().address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;
  return {
    async call(name, input = {}, options = {}) {
      const [module, operation] = name.split('.');
      const headers: Record<string, string> = {};
      if (options.cookie) headers.cookie = options.cookie;
      let res: Response;
      if (QUERIES.has(name)) {
        const query = new URLSearchParams(Object.entries(input).map(([k, v]) => [k, String(v)])).toString();
        res = await fetch(`${base}/api/${module}/${operation}${query ? `?${query}` : ''}`, { headers });
      } else {
        if (options.origin !== null) headers.origin = options.origin ?? PUBLIC_URL;
        headers['content-type'] = 'application/json';
        res = await fetch(`${base}/api/${module}/${operation}`, { method: 'POST', headers, body: JSON.stringify(input) });
      }
      const text = await res.text();
      const setCookie = res.headers.get('set-cookie');
      const value = setCookie ? /^session=([^;]*)/.exec(setCookie)?.[1] : undefined;
      return { status: res.status, body: text ? (JSON.parse(text) as unknown) : null, setCookie, cookie: value ? `session=${value}` : null };
    },
    close: () => nest.close(),
  };
}
