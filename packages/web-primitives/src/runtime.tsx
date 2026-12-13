// The app-level context of the pages: the generated client and the current language (spec 004b
// research R5). The app passes its own `createApiClient()` instance, so pages reach the API only
// through the generated client (FR-003).
import { createContext, useContext, type ReactNode } from 'react';
import type { ErrorBody, Outcome } from './states.js';
import type { Language } from './text.js';

/** The generated client (`createApiClient()`); any openapi-fetch client fits. */
export interface PagesClient {
  GET(...args: never[]): Promise<unknown>;
  POST(...args: never[]): Promise<unknown>;
}

interface FetchResult {
  data?: unknown;
  error?: unknown;
  response: Response;
}
type LooseClient = Record<'GET' | 'POST', (path: string, init: object) => Promise<FetchResult>>;

interface PagesContextValue {
  client: LooseClient;
  language: Language;
  /** Spec 006: called with the current path when a page's load or a detail action answers 401. */
  onUnauthenticated: ((path: string) => void) | undefined;
}

const PagesContext = createContext<PagesContextValue | null>(null);

export function PagesProvider({
  client,
  language,
  onUnauthenticated,
  children,
}: {
  client: PagesClient;
  language: Language;
  /** Where a signed-out person goes (spec 006): usually sign-in with this path to return to. Without it, a 401 shows the error state. */
  onUnauthenticated?: (path: string) => void;
  children: ReactNode;
}) {
  return <PagesContext.Provider value={{ client: client as unknown as LooseClient, language, onUnauthenticated }}>{children}</PagesContext.Provider>;
}

export function usePages(): PagesContextValue {
  const value = useContext(PagesContext);
  if (value === null) throw new Error('Pages need <PagesProvider client={createApiClient()} language={…}> above them');
  return value;
}

/** 004's standard error body, or null for anything else (a proxy's HTML page, a bare string). */
export function errorBodyOf(value: unknown): ErrorBody | null {
  const e = (value as { error?: { code?: unknown; message?: unknown; issues?: unknown } } | null)?.error;
  if (typeof e !== 'object' || e === null || typeof e.code !== 'string' || typeof e.message !== 'string') return null;
  const issues = Array.isArray(e.issues)
    ? e.issues.filter((i): i is { path: string; message: string } => typeof i?.path === 'string' && typeof i?.message === 'string')
    : undefined;
  return { error: { code: e.code, message: e.message, ...(issues === undefined ? {} : { issues }) } };
}

/** One operation call through the generated client, as an Outcome; never throws. */
export async function call(client: LooseClient, method: 'GET' | 'POST', path: string, init: object): Promise<Outcome<unknown>> {
  try {
    const r = await client[method](path, init);
    if (r.error !== undefined || !r.response.ok) return { ok: false, status: r.response.status, error: errorBodyOf(r.error) };
    return { ok: true, status: r.response.status, data: r.data };
  } catch {
    return { ok: false, status: null, error: null };
  }
}
