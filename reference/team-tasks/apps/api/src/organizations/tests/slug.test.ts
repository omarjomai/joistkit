// FR-007 slugs (spec 006 T027): lower case, Latin letters and digits joined by `-`, `org` when the
// name has none, and `-` with 4 random characters when the slug is taken.
import { describe, expect, it } from 'vitest';
import { slugFrom, withSuffix } from '../server/slug.js';

describe('organization slugs', () => {
  it('lower-cases the name and joins letters and digits with "-"', () => {
    expect(slugFrom('Blue Desk')).toBe('blue-desk');
    expect(slugFrom('  ACME   Tools 2026!! ')).toBe('acme-tools-2026');
    expect(slugFrom('Café Crème')).toBe('cafe-creme');
  });

  it('gives "org" to a name with no Latin letter or digit (an Arabic name)', () => {
    expect(slugFrom('فريق المهام')).toBe('org');
    expect(slugFrom('---')).toBe('org');
  });

  it('keeps the Latin part of a mixed name', () => {
    expect(slugFrom('فريق Alpha')).toBe('alpha');
  });

  it('a taken slug gets "-" and 4 random characters', () => {
    const a = withSuffix('blue-desk');
    expect(a).toMatch(/^blue-desk-[a-z0-9]{4}$/);
    const many = new Set(Array.from({ length: 50 }, () => withSuffix('x')));
    expect(many.size).toBeGreaterThan(45);
  });

  it('stays short for a long name', () => {
    expect(slugFrom('a'.repeat(100)).length).toBeLessThanOrEqual(60);
  });
});
