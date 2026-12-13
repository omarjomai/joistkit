import { defineDetailPage } from '@joistkit/web-primitives';
import { keepOneOwner, memberFields, notInOrganization } from '../texts.js';

/** One member, with remove for the owner (Story 5; changing a role was cut at the size checkpoint). */
export const memberPage = defineDetailPage({
  id: 'members-roles.member',
  path: '/members/:id',
  title: { en: 'Member', ar: 'عضو' },
  operation: '/api/members-roles/get',
  fields: memberFields,
  notFound: notInOrganization,
  actions: [
    {
      label: { en: 'Remove from the organization', ar: 'إزالة من المنظمة' },
      operation: '/api/members-roles/remove',
      input: (member) => ({ userId: member.id }),
      then: () => '/members',
      confirm: { en: 'Remove this person from the organization? They lose access at once.', ar: 'هل تريد إزالة هذا الشخص من المنظمة؟ سيفقد الوصول فورًا.' },
      tone: 'danger',
      refusals: { conflict: keepOneOwner, not_found: notInOrganization },
    },
  ],
});
