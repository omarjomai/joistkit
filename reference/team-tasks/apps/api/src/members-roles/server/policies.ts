import { can } from '@joistkit/primitives';

/** See the organization's members (owner and member). */
export const view = can('members-roles.view');
/** Change a member's role, remove a member (owner). */
export const manage = can('members-roles.manage');
