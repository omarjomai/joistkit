import { describe, expect, it } from 'vitest';
import { Email } from './schemas.js';

describe('Email', () => {
  it('accepts ordinary addresses', () => {
    expect(Email.parse(' Sara@Example.ORG ')).toBe('sara@example.org');
    expect(Email.safeParse('a.b@c.d.e').success).toBe(true);
    expect(Email.safeParse('not-an-email').success).toBe(false);
  });

  // The pattern takes seconds on long input like this one; the length check must stop it first.
  it('rejects a 100,000-character email quickly, without running the pattern', () => {
    const long = `a@${'.'.repeat(99_997)}@`;
    expect(long).toHaveLength(100_000);
    const started = performance.now();
    const result = Email.safeParse(long);
    const elapsed = performance.now() - started;
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.code)).toEqual(['too_big']);
    expect(elapsed).toBeLessThan(250);
  });
});
