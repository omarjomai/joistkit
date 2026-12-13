// The actor resolver (spec 006 research R3; FR-005, FR-006): who a request acts as. The session
// cookie → the session (renewed when due) → the person → the organization the session acts in →
// the membership there → the role's permissions. It lives in this module, with module tests,
// because it is tenant isolation's core (constitution IV); main.ts only passes it to createServer.
import { anonymousActor, readSessionToken, type Actor, type ActorResolver, type Database } from '@joistkit/primitives';
import { findSession, setSessionOrganization } from '../../auth/server/public.js';
import { membershipOf, membershipsOf } from './memberships.js';
import type { Role } from './schema.js';

/** The permissions of each role (the app root's roles.ts). */
export type RoleMap = Readonly<Record<Role, readonly string[]>>;

export function createActorResolver(options: { roles: RoleMap; db: Database }): ActorResolver {
  const { roles, db } = options;
  const permissionsOf = (role: Role) => new Set(roles[role]);
  return async (req) => {
    const token = readSessionToken(req);
    if (token === null) return anonymousActor;
    const session = await findSession(db, token);
    if (session === null) return anonymousActor;
    const actor = (organizationId: string | null, permissions: ReadonlySet<string>): Actor => ({ userId: session.userId, organizationId, permissions, sessionId: session.id });

    if (session.actingOrganizationId !== null) {
      const membership = await membershipOf(db, session.userId, session.actingOrganizationId);
      if (membership !== null) return actor(membership.organizationId, permissionsOf(membership.role));
      // Removed, or switched to an organization the person does not belong to: this request acts in
      // no organization (it was meant for that one), and the next one falls back below.
      await setSessionOrganization(db, session.id, null);
      return actor(null, new Set());
    }
    const [oldest] = await membershipsOf(db, session.userId);
    if (oldest === undefined) return actor(null, new Set());
    await setSessionOrganization(db, session.id, oldest.organizationId);
    return actor(oldest.organizationId, permissionsOf(oldest.role));
  };
}
