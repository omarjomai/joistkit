import { describe, expect, it } from 'vitest';
import { linkExpiry, linkState } from './password-link.js';

const sentAt = new Date('2026-10-01T10:00:00Z');
const link = { usedAt: null, expiresAt: linkExpiry(sentAt) };

describe('linkState', () => {
  it('is valid for 7 days, then expired', () => {
    expect(linkState(link, new Date('2026-10-08T09:59:59Z'))).toBe('valid');
    expect(linkState(link, new Date('2026-10-08T10:00:00Z'))).toBe('expired');
  });

  it('works only once, and unknown links are expired', () => {
    expect(linkState({ ...link, usedAt: sentAt }, sentAt)).toBe('expired');
    expect(linkState(undefined, sentAt)).toBe('expired');
  });
});
