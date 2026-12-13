import { defineDetailPage } from '@joistkit/web-primitives';
import { keepOneOwner } from '../../../members-roles/web/public.js';

/**
 * The organization start page, with leave (spec 006 FR-018). Only the organization the person acts in is
 * found; the header switches to one of the person's own organizations before this page loads.
 */
export const organizationPage = defineDetailPage({
  id: 'organizations.organization',
  path: '/organizations/:id',
  title: { en: 'Organization', ar: 'المنظمة' },
  operation: '/api/organizations/get',
  fields: [
    { field: 'name', label: { en: 'Name', ar: 'الاسم' } },
    { field: 'slug', label: { en: 'Short name', ar: 'الاسم المختصر' } },
  ],
  notFound: { en: 'This organization is not one you act in.', ar: 'هذه المنظمة ليست المنظمة التي تعمل فيها.' },
  actions: [
    {
      label: { en: 'Leave the organization', ar: 'مغادرة المنظمة' },
      operation: '/api/members-roles/leave',
      input: () => ({}),
      then: () => '/',
      confirm: { en: 'Leave this organization? You lose access to it at once.', ar: 'هل تريد مغادرة هذه المنظمة؟ ستفقد الوصول إليها فورًا.' },
      tone: 'danger',
      refusals: { conflict: keepOneOwner },
    },
  ],
});
