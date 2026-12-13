// Module members-roles (spec 006): memberships and roles, and the actor resolver that turns a
// session into the organization and permissions a request acts with.
import { defineModule } from '@joistkit/primitives';
import { onInvitationAccepted, onInvitationCreated, onOrganizationCreated } from './events.js';
import { get } from './operations/get.js';
import { leave } from './operations/leave.js';
import { list } from './operations/list.js';
import { mine } from './operations/mine.js';
import { remove } from './operations/remove.js';
import { manage, view } from './policies.js';
import { memberships } from './schema.js';

export const membersRoles = defineModule({
  id: 'members-roles',
  policies: [view, manage],
  entities: [memberships],
  operations: [mine, list, get, remove, leave],
  handlers: [onOrganizationCreated, onInvitationCreated, onInvitationAccepted],
  auditCommands: true,
});
