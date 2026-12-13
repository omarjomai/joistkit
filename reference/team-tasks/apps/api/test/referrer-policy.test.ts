import { describe, expect, it, vi } from 'vitest';
import { referrerPolicy } from '../src/referrer-policy.js';

// Spec 006 research R8: the web app's pages say Referrer-Policy: same-origin. main.ts adds this
// middleware before the web app's files; the end-to-end flows read the header on a real page.
describe('referrerPolicy', () => {
  it('sets Referrer-Policy: same-origin and passes the request on without answering it', () => {
    const setHeader = vi.fn();
    const next = vi.fn();
    referrerPolicy({}, { setHeader }, next);
    expect(setHeader).toHaveBeenCalledWith('Referrer-Policy', 'same-origin');
    expect(next).toHaveBeenCalledOnce();
  });
});
