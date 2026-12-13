// Which role may do what. The server enforces it; the web app uses it to hide actions.
import type { Role } from './schemas.js';

const everyone = ['owner', 'coordinator', 'viewer'] as const;
const editors = ['owner', 'coordinator'] as const;

export const permissions = {
  'volunteers.read': everyone,
  'volunteers.write': editors,
  'volunteers.delete': editors,
  'members.read': everyone,
  'members.invite': ['owner'],
  'activityLog.read': ['owner'],
  'activities.read': everyone,
  'activities.write': editors,
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;

export function can(role: Role, permission: Permission): boolean {
  return (permissions[permission] as readonly Role[]).includes(role);
}
