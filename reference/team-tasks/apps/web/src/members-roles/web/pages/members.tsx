import { defineListPage } from '@joistkit/web-primitives';
import { memberFields } from '../texts.js';

/** The organization's members (FR-008: everyone in it); a row opens the member. */
export const membersPage = defineListPage({
  id: 'members-roles.members',
  path: '/members',
  title: { en: 'Members', ar: 'الأعضاء' },
  operation: '/api/members-roles/list',
  rows: 'members',
  columns: memberFields,
  // Never empty: the person looking at the list is a member of it.
  empty: { en: 'No members.', ar: 'لا يوجد أعضاء.' },
  rowAction: '/members/:id',
});
