import { describe, expect, it } from 'vitest';
import { readCookie } from './auth.js';

const request = (cookie?: string) => ({ headers: cookie === undefined ? {} : { cookie } });

describe('readCookie', () => {
  it('finds a cookie among others and decodes it', () => {
    expect(readCookie(request('theme=dark; sid=abc%2Fdef=='), 'sid')).toBe('abc/def==');
  });

  it('gives nothing when the cookie or the header is missing', () => {
    expect(readCookie(request('theme=dark'), 'sid')).toBeUndefined();
    expect(readCookie(request(), 'sid')).toBeUndefined();
  });

  it('treats a malformed cookie as no session instead of failing the request', () => {
    expect(() => readCookie(request('sid=%E0%A4%A'), 'sid')).not.toThrow();
    expect(readCookie(request('theme=dark; sid=%E0%A4%A'), 'sid')).toBeUndefined();
  });
});
