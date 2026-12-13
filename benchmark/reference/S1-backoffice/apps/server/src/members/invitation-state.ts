// An invitation link works once, until it is revoked, and for 7 days.
export const INVITATION_DAYS = 7;

export interface InvitationLike {
  status: 'pending' | 'accepted' | 'revoked';
  expiresAt: Date;
}

export function invitationState(invitation: InvitationLike | undefined, now: Date): 'valid' | 'expired' {
  if (!invitation || invitation.status !== 'pending') return 'expired';
  return invitation.expiresAt.getTime() > now.getTime() ? 'valid' : 'expired';
}

export const invitationExpiry = (now: Date): Date => new Date(now.getTime() + INVITATION_DAYS * 24 * 3600 * 1000);
