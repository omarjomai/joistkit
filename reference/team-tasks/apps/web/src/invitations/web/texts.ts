// Texts of the invitation pages, in both languages (spec 006 FR-018, contracts/screens.md).
import type { Text, ValueTexts } from '@joistkit/web-primitives';
import { roleLabel, roleTexts } from '../../members-roles/web/public.js';

export const statusTexts = {
  pending: { en: 'Pending', ar: 'قيد الانتظار' },
  expired: { en: 'Expired', ar: 'منتهية الصلاحية' },
  accepted: { en: 'Accepted', ar: 'مقبولة' },
  revoked: { en: 'Revoked', ar: 'ملغاة' },
} satisfies ValueTexts;

export const labels = {
  email: { en: 'Email address', ar: 'البريد الإلكتروني' },
  status: { en: 'Status', ar: 'الحالة' },
  expiresAt: { en: 'Expires', ar: 'تنتهي في' },
  invitedBy: { en: 'Invited by', ar: 'دعاه' },
} satisfies Record<string, Text>;

export const alreadyInvited: Text = { en: 'This person is already a member, or was just invited.', ar: 'هذا الشخص عضو بالفعل، أو دُعي للتو.' };
export const noLongerPending: Text = { en: 'This invitation is no longer pending.', ar: 'لم تعد هذه الدعوة قيد الانتظار.' };

/** What the list's columns and the invitation page's fields show. */
export const shownFields = [
  { field: 'email', label: labels.email },
  { field: 'role', label: roleLabel, values: roleTexts },
  { field: 'status', label: labels.status, values: statusTexts },
  { field: 'expiresAt', label: labels.expiresAt },
  { field: 'invitedBy', label: labels.invitedBy },
] as const;
