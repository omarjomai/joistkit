import { describe, expect, it } from 'vitest';
import { invitationExpiry, invitationState } from './invitation-state.js';

const sentAt = new Date('2026-10-01T10:00:00Z');
const pending = { status: 'pending' as const, expiresAt: invitationExpiry(sentAt) };

describe('invitationState', () => {
  it('is valid for 7 days after sending', () => {
    expect(invitationState(pending, new Date('2026-10-08T09:59:59Z'))).toBe('valid');
    expect(invitationState(pending, new Date('2026-10-08T10:00:00Z'))).toBe('expired');
  });

  it('expires once used or revoked, and for unknown links', () => {
    expect(invitationState({ ...pending, status: 'accepted' }, sentAt)).toBe('expired');
    expect(invitationState({ ...pending, status: 'revoked' }, sentAt)).toBe('expired');
    expect(invitationState(undefined, sentAt)).toBe('expired');
  });
});
