// One Express router built from the operation registry (research R6, contracts/http-api.md): no
// hand-written controller per operation. Queries read a flat input from the query string,
// commands read a JSON body; errors use the standard body and status (data-model.md).
import express, { type Request, type Response, type Router } from 'express';
import type { Actor } from './actor.js';
import type { QueryFieldType, RegisteredOperation, Registry } from './app.js';
import { Forbidden, toErrorResponse, Unauthenticated } from './errors.js';
import { executeOperation } from './executor.js';
import type { Store } from './store.js';

export type ActorResolver = (req: Request) => Actor | Promise<Actor>;

export interface RouterOptions {
  /** The app's public URL (spec 006): the origin of the Origin check and the cookie's Secure flag. */
  publicUrl?: string;
}

/** The session cookie (spec 006, research R1). The server-side expiry decides; the cookie only carries the token. */
export const SESSION_COOKIE = 'session';
const SESSION_MAX_AGE = 400 * 24 * 60 * 60;

/** The session cookie's value, or null. */
export function readSessionToken(req: Pick<Request, 'headers'>): string | null {
  const header = req.headers.cookie;
  if (typeof header !== 'string') return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0 || part.slice(0, eq).trim() !== SESSION_COOKIE) continue;
    const raw = part.slice(eq + 1).trim();
    if (raw === '') return null;
    try {
      return decodeURIComponent(raw);
    } catch {
      return null;
    }
  }
  return null;
}

function cookie(value: string, maxAge: number, secure: boolean): string {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

function coerce(value: unknown, type: QueryFieldType): unknown {
  if (typeof value !== 'string') return value;
  if (type === 'number') return value.trim() === '' ? value : Number(value);
  if (type === 'boolean') return value === 'true' ? true : value === 'false' ? false : value;
  return value;
}

function inputFrom(req: Request, op: RegisteredOperation): unknown {
  if (!op.queryFields) return req.body ?? {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(req.query)) {
    const type = op.queryFields.get(key);
    out[key] = type ? coerce(value, type) : value;
  }
  return out;
}

export function buildRouter(registry: Registry, store: Store, resolveActor: ActorResolver, log?: (err: unknown) => void, options: RouterOptions = {}): Router {
  const router = express.Router();
  const origin = options.publicUrl === undefined ? undefined : new URL(options.publicUrl).origin;
  const secure = options.publicUrl !== undefined && new URL(options.publicUrl).protocol === 'https:';
  router.use('/api', express.json({ limit: '1mb' }));
  for (const op of registry.operations) {
    const handle = async (req: Request, res: Response) => {
      try {
        // A state-changing request that carries the session cookie must come from the app's own
        // origin (spec 006 R1); SameSite=Lax is the first guard, this is the second.
        if (origin !== undefined && req.method !== 'GET' && req.method !== 'HEAD' && readSessionToken(req) !== null && req.header('origin') !== origin) {
          throw new Forbidden('Cross-site request refused');
        }
        const actor = await resolveActor(req);
        let output = await executeOperation(registry, store, op, inputFrom(req, op), actor);
        if (op.def.session === 'start') {
          // The call has committed (a failed sign-in keeps its record); a null token is a refusal.
          const { sessionToken, ...rest } = output as { sessionToken: string | null };
          if (typeof sessionToken !== 'string') throw new Unauthenticated('The sign-in was not accepted.');
          res.setHeader('Set-Cookie', cookie(encodeURIComponent(sessionToken), SESSION_MAX_AGE, secure));
          output = rest;
        } else if (op.def.session === 'end') {
          res.setHeader('Set-Cookie', cookie('', 0, secure));
        }
        if (output === undefined) res.status(204).end();
        else res.status(200).json(output);
      } catch (err) {
        const { status, body } = toErrorResponse(err, log);
        res.status(status).json(body);
      }
    };
    const method = op.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
    router[method](op.path, (req, res) => void handle(req, res));
  }
  // A malformed JSON body is a validation error, not an internal one.
  router.use('/api', (err: unknown, _req: Request, res: Response, next: (err?: unknown) => void) => {
    if ((err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: { code: 'validation', message: 'The request body is not valid JSON' } });
      return;
    }
    next(err);
  });
  return router;
}
