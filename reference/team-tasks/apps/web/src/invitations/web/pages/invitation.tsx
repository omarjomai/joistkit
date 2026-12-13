import { defineDetailPage } from '@joistkit/web-primitives';
import { notInOrganization } from '../../../members-roles/web/public.js';
import { alreadyInvited, noLongerPending, shownFields } from '../texts.js';

/** One invitation, with revoke and send again (FR-009, FR-011). */
export const invitationPage = defineDetailPage({
  id: 'invitations.invitation',
  path: '/invitations/:id',
  title: { en: 'Invitation', ar: 'الدعوة' },
  operation: '/api/invitations/get',
  fields: shownFields,
  notFound: notInOrganization,
  actions: [
    {
      label: { en: 'Send again', ar: 'إرسال مرة أخرى' },
      operation: '/api/invitations/create',
      input: (invitation) => ({ email: invitation.email, role: invitation.role }),
      refusals: { conflict: alreadyInvited },
    },
    {
      label: { en: 'Revoke', ar: 'إلغاء الدعوة' },
      operation: '/api/invitations/revoke',
      input: (invitation) => ({ id: invitation.id }),
      confirm: { en: 'Revoke this invitation? Its link will stop working.', ar: 'هل تريد إلغاء هذه الدعوة؟ سيتوقف رابطها عن العمل.' },
      tone: 'danger',
      refusals: { conflict: noLongerPending, not_found: notInOrganization },
    },
  ],
});
