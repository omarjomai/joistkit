import { describe, expect, expectTypeOf, it } from 'vitest';
import { builtIn } from '../../src/i18n.js';
import { pick, type Text } from '../../src/text.js';

describe('texts in both languages (FR-007)', () => {
  it('picks the current language', () => {
    const t: Text = { en: 'Notes', ar: 'الملاحظات' };
    expect([pick(t, 'en'), pick(t, 'ar')]).toEqual(['Notes', 'الملاحظات']);
  });

  it('ships every built-in text in English and Arabic, non-empty and different', () => {
    for (const [key, t] of Object.entries(builtIn)) {
      expect(t.en.length, key).toBeGreaterThan(0);
      expect(t.ar.length, key).toBeGreaterThan(0);
      expect(t.ar, key).not.toBe(t.en);
      expect(t.ar, key).toMatch(/[؀-ۿ]/);
    }
  });

  it('requires both languages by type', () => {
    expectTypeOf<{ en: string }>().not.toMatchTypeOf<Text>();
    expectTypeOf<{ en: string; ar: string }>().toMatchTypeOf<Text>();
  });
});
