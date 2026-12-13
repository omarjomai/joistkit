import { defineFormPage } from '@joistkit/web-primitives';
import { roleLabel, roleOptions } from '../../../members-roles/web/public.js';
import { alreadyInvited, labels } from '../texts.js';

/** Invite an address with a role (FR-009); an address with a pending invitation is sent it again. */
export const newInvitationPage = defineFormPage({
  id: 'invitations.new',
  path: '/invitations/new',
  title: { en: 'Invite someone', ar: 'دعوة شخص' },
  operation: '/api/invitations/create',
  fields: {
    email: { label: labels.email },
    role: { label: roleLabel, control: 'choice', options: roleOptions },
  },
  submit: { en: 'Send the invitation', ar: 'إرسال الدعوة' },
  then: (output) => `/invitations/${output.id}`,
  refusals: { conflict: alreadyInvited },
  notApplicable: { loading: 'A form loads nothing before it is sent.', empty: 'A form loads nothing before it is sent.' },
});
