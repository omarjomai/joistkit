// The invitation email (spec 006 contracts/email.md), in Arabic and English, as plain text and
// simple HTML. Every value put into the HTML is escaped. The link is the only place of the secret.

export interface InvitationValues {
  inviterName: string;
  organizationName: string;
  role: 'owner' | 'member';
  /** The full accept link, with the secret. */
  link: string;
  expiresAt: Date;
}

export interface Rendered {
  subject: string;
  text: string;
  html: string;
}

const escape = (value: string): string => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const ROLE = { en: { owner: 'owner', member: 'member' }, ar: { owner: 'مالك', member: 'عضو' } } as const;

export function invitation(language: 'ar' | 'en', v: InvitationValues): Rendered {
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'UTC' }).format(v.expiresAt);
  const role = ROLE[language][v.role];
  if (language === 'ar') {
    const subject = `دعوة للانضمام إلى ${v.organizationName}`;
    const lines = [`دعاك ${v.inviterName} للانضمام إلى ${v.organizationName} بصفة ${role}.`, `افتح هذا الرابط لقبول الدعوة: ${v.link}`, `تنتهي صلاحية الدعوة في ${date}.`];
    const html = `<div dir="rtl" lang="ar"><p>دعاك ${escape(v.inviterName)} للانضمام إلى ${escape(v.organizationName)} بصفة ${escape(role)}.</p><p><a href="${escape(v.link)}">قبول الدعوة</a></p><p>تنتهي صلاحية الدعوة في ${escape(date)}.</p></div>`;
    return { subject, text: lines.join('\n\n'), html };
  }
  const subject = `Invitation to join ${v.organizationName}`;
  const lines = [`${v.inviterName} invited you to join ${v.organizationName} as ${role === 'owner' ? 'an owner' : 'a member'}.`, `Open this link to accept: ${v.link}`, `The invitation expires on ${date}.`];
  const html = `<div lang="en"><p>${escape(v.inviterName)} invited you to join ${escape(v.organizationName)} as ${role === 'owner' ? 'an owner' : 'a member'}.</p><p><a href="${escape(v.link)}">Accept the invitation</a></p><p>The invitation expires on ${escape(date)}.</p></div>`;
  return { subject, text: lines.join('\n\n'), html };
}
