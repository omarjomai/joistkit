import { defineDetailPage } from '@joistkit/web-primitives';
import { roleLabel, roleTexts } from '../../../members-roles/web/public.js';
import { secretFromPath } from '../secret.js';
import { labels, statusTexts } from '../texts.js';

/**
 * Accept an invitation (spec 006 Story 3, FR-012, FR-013): who invites, to what, with which role, its
 * state and whether the signed-in person has the invited address; then accept, which lands in the
 * organization. Signed out, accepting sends the person to sign-in (or sign-up), which returns here.
 */
export const acceptPage = defineDetailPage({
  id: 'invitations.accept',
  path: '/invitations/accept/:id',
  title: { en: 'Join an organization', ar: 'الانضمام إلى منظمة' },
  operation: '/api/invitations/preview',
  fields: [
    { field: 'organizationName', label: { en: 'Organization', ar: 'المنظمة' } },
    { field: 'inviterName', label: { en: 'Invited by', ar: 'دعاك' } },
    { field: 'role', label: roleLabel, values: roleTexts },
    { field: 'email', label: { en: 'For the address', ar: 'للعنوان' } },
    { field: 'state', label: labels.status, values: statusTexts },
    {
      field: 'signedInAsInvitee',
      label: { en: 'Signed in with that address', ar: 'مسجَّل الدخول بهذا العنوان' },
      values: { true: { en: 'Yes', ar: 'نعم' }, false: { en: 'No: sign in with the invited address', ar: 'لا: سجّل الدخول بالعنوان المدعو' } },
    },
  ],
  notFound: { en: 'This invitation link is not valid. Ask for a new invitation.', ar: 'رابط الدعوة هذا غير صالح. اطلب دعوة جديدة.' },
  actions: [
    {
      label: { en: 'Accept and join', ar: 'قبول والانضمام' },
      operation: '/api/invitations/accept',
      input: () => ({ id: secretFromPath() }),
      then: (output) => `/organizations/${output.organizationId}`,
      refusals: {
        conflict: { en: 'This invitation can no longer be accepted.', ar: 'لم يعد بالإمكان قبول هذه الدعوة.' },
        not_found: { en: 'This invitation link is not valid. Ask for a new invitation.', ar: 'رابط الدعوة هذا غير صالح. اطلب دعوة جديدة.' },
      },
    },
  ],
});
