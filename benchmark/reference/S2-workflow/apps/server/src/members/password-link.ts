// A "set password" link works once and for 7 days.
export const LINK_DAYS = 7;

export interface PasswordLinkLike {
  usedAt: Date | null;
  expiresAt: Date;
}

export function linkState(link: PasswordLinkLike | undefined, now: Date): 'valid' | 'expired' {
  if (!link || link.usedAt) return 'expired';
  return link.expiresAt.getTime() > now.getTime() ? 'valid' : 'expired';
}

export const linkExpiry = (now: Date): Date => new Date(now.getTime() + LINK_DAYS * 24 * 3600 * 1000);
