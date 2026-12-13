import { defineListPage } from '@joistkit/web-primitives';
import { shownFields } from '../texts.js';

/** The organization's pending and expired invitations (FR-011); a row opens the invitation. */
export const invitationsPage = defineListPage({
  id: 'invitations.list',
  path: '/invitations',
  title: { en: 'Invitations', ar: 'الدعوات' },
  operation: '/api/invitations/list',
  rows: 'invitations',
  columns: shownFields,
  empty: { en: 'No pending invitations.', ar: 'لا توجد دعوات قيد الانتظار.' },
  rowAction: '/invitations/:id',
  actions: [{ label: { en: 'Invite someone', ar: 'دعوة شخص' }, to: '/invitations/new' }],
});
