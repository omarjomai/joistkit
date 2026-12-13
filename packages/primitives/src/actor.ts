// The caller as an operation sees it (data-model.md "Actor"). Provider-neutral: the app's actor
// resolver fills it (spec 006's sessions); tests use testActor.

export interface Actor {
  readonly userId: string | null;
  readonly organizationId: string | null;
  readonly permissions: ReadonlySet<string>;
  /** The caller's session (spec 006), so a session-ending operation knows which one. Null without one. */
  readonly sessionId?: string | null;
}

export const anonymousActor: Actor = Object.freeze({ userId: null, organizationId: null, permissions: new Set<string>(), sessionId: null });

export function testActor(options: { userId?: string | null; organizationId?: string | null; permissions?: readonly string[]; sessionId?: string | null } = {}): Actor {
  return {
    userId: options.userId === undefined ? 'test-user' : options.userId,
    organizationId: options.organizationId === undefined ? 'test-org' : options.organizationId,
    permissions: new Set(options.permissions ?? []),
    sessionId: options.sessionId ?? null,
  };
}

/** The serialisable form stored with a job, so the job runs as the actor that enqueued it. */
export interface StoredActor {
  userId: string | null;
  organizationId: string | null;
  permissions: string[];
}

export const storeActor = (a: Actor): StoredActor => ({ userId: a.userId, organizationId: a.organizationId, permissions: [...a.permissions].sort() });
export const loadActor = (s: StoredActor | null | undefined): Actor =>
  s ? { userId: s.userId, organizationId: s.organizationId, permissions: new Set(s.permissions), sessionId: null } : anonymousActor;
