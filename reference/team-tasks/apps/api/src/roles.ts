// The app's roles and the permissions each one has (spec 006 FR-008, data-model.md "Role map").
// It belongs to the app, not to a module: spec 007 adds its permissions to both roles, and app #2
// sets its own. main.ts passes it to members-roles' actor resolver.
import type { RoleMap } from './members-roles/server/public.js';

export const roles = {
  owner: ['members-roles.view', 'members-roles.manage', 'invitations.manage'],
  member: ['members-roles.view'],
} as const satisfies RoleMap;
