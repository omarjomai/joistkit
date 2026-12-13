import { describe, expect, it } from 'vitest';
import { appTitle, validateAppName } from '../src/app-name.ts';

describe('validateAppName (data-model.md, App name)', () => {
  it.each(['a', 'acme', 'acme-portal', 'a1', 'shop2-admin-3', 'x'.repeat(50)])('accepts %s', (name) => {
    expect(validateAppName(name)).toEqual({ ok: true });
  });

  it.each([
    ['', 'length'],
    ['x'.repeat(51), 'length'],
    ['Acme', 'pattern'],
    ['acme portal', 'pattern'],
    ['1acme', 'pattern'],
    ['acme-', 'pattern'],
    ['acme--portal', 'pattern'],
    ['acme_portal', 'pattern'],
    ['acmé', 'pattern'],
  ])('rejects %j (%s rule)', (name, kind) => {
    const result = validateAppName(name);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.rule).toContain(kind === 'length' ? '1–50' : 'lowercase');
  });

  it.each(['joist', 'node_modules', 'app', 'api', 'web', 'test', 'con', 'prn', 'aux', 'nul', 'com1', 'com9', 'lpt1', 'lpt9'])(
    'rejects reserved name %s',
    (name) => {
      const result = validateAppName(name);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.rule).toContain('reserved');
    },
  );

  it('accepts names that only start like a reserved one', () => {
    expect(validateAppName('com10')).toEqual({ ok: true });
    expect(validateAppName('api-gateway')).toEqual({ ok: true });
  });
});

describe('appTitle', () => {
  it.each([
    ['acme-portal', 'Acme Portal'],
    ['acme', 'Acme'],
    ['shop2-admin-3', 'Shop2 Admin 3'],
  ])('%s -> %s', (name, title) => {
    expect(appTitle(name)).toBe(title);
  });
});
