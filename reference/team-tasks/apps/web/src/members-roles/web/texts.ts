// The members' texts in both languages (spec 006 package change 9: fixed values in the page's language).
import type { Text, ValueTexts } from '@joistkit/web-primitives';

export const roleTexts = {
  owner: { en: 'Owner', ar: 'مالك' },
  member: { en: 'Member', ar: 'عضو' },
} satisfies ValueTexts;

export const roleOptions = [
  { value: 'member', label: roleTexts.member },
  { value: 'owner', label: roleTexts.owner },
] as const;

export const roleLabel: Text = { en: 'Role', ar: 'الدور' };
export const notInOrganization: Text = { en: 'Not found in this organization.', ar: 'غير موجود في هذه المنظمة.' };
export const keepOneOwner: Text = { en: 'An organization must keep at least one owner.', ar: 'يجب أن يبقى للمنظمة مالك واحد على الأقل.' };

/** What the members list's columns and the member page's fields show. */
export const memberFields = [
  { field: 'name', label: { en: 'Name', ar: 'الاسم' } },
  { field: 'email', label: { en: 'Email address', ar: 'البريد الإلكتروني' } },
  { field: 'role', label: roleLabel, values: roleTexts },
  { field: 'joinedAt', label: { en: 'Joined', ar: 'انضم في' } },
] as const;
