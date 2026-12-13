// Who may call an operation (spec FR-008). A policy is required on every operation and there is
// no public default. Permissions are named `<module>.<action>` and declared with `can` in the
// module's server/policies.ts; `publicAccess` and `signedIn` are the two non-permission policies.
import type { Actor } from './actor.js';

export interface PermissionPolicy<P extends string = string> {
  readonly kind: 'permission';
  readonly permission: P;
}
export interface PublicPolicy {
  readonly kind: 'public';
}
export interface SignedInPolicy {
  readonly kind: 'signedIn';
}
export type Policy = PermissionPolicy | PublicPolicy | SignedInPolicy;

/** A policy that passes when the actor holds `permission`. */
export function can<const P extends `${string}.${string}`>(permission: P): PermissionPolicy<P> {
  if (!/^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/.test(permission)) {
    throw new Error(`can("${permission}"): permissions are named <module>.<action> in lower-case kebab-case`);
  }
  return Object.freeze({ kind: 'permission', permission });
}

export const publicAccess: PublicPolicy = Object.freeze({ kind: 'public' });
export const signedIn: SignedInPolicy = Object.freeze({ kind: 'signedIn' });

export function allows(policy: Policy, actor: Actor): boolean {
  switch (policy.kind) {
    case 'public':
      return true;
    case 'signedIn':
      return actor.userId !== null;
    case 'permission':
      return actor.permissions.has(policy.permission);
  }
}

export function describePolicy(policy: Policy): string {
  return policy.kind === 'permission' ? policy.permission : policy.kind;
}
