// Spec 006 T032: sign-in returns only to a path of this app (contracts/screens.md "Guard").
import { describe, expect, it } from 'vitest';
import { isAcceptPath, nextPath, signInPath } from '../next-path.js';

describe('nextPath', () => {
  it('returns a path of this app, with its query string', () => {
    expect(nextPath('?next=%2Forganizations%2Fabc%3Ftab%3D1')).toBe('/organizations/abc?tab=1');
    expect(nextPath('?next=/invitations/accept/s3cr3t')).toBe('/invitations/accept/s3cr3t');
  });

  it('refuses another site: //evil, /\\evil and absolute URLs return to /', () => {
    expect(nextPath('?next=//evil.test/x')).toBe('/');
    expect(nextPath('?next=%2F%2Fevil.test')).toBe('/');
    expect(nextPath('?next=/%5Cevil.test')).toBe('/');
    expect(nextPath('?next=https://evil.test/')).toBe('/');
    expect(nextPath('?next=javascript:alert(1)')).toBe('/');
    expect(nextPath('?next=organizations')).toBe('/');
    // A tab or a newline is dropped by the browser's URL parser: `/\t/evil` would become `//evil`.
    expect(nextPath('?next=%2F%09%2Fevil.example')).toBe('/');
    expect(nextPath('?next=%2F%0A%2Fevil.example')).toBe('/');
    expect(nextPath('?next=%2Fmembers%7F')).toBe('/');
  });

  it('returns / without a next parameter', () => {
    expect(nextPath('')).toBe('/');
    expect(nextPath('?other=1')).toBe('/');
  });

  it('reads the current page by default', () => {
    window.history.replaceState(null, '', '/sign-in?next=%2Fmembers');
    expect(nextPath()).toBe('/members');
  });
});

describe('signInPath and isAcceptPath', () => {
  it('builds the sign-in link that returns to a path', () => {
    expect(signInPath('/members?x=1')).toBe('/sign-in?next=%2Fmembers%3Fx%3D1');
    expect(nextPath(signInPath('/members?x=1').slice('/sign-in'.length))).toBe('/members?x=1');
  });

  it('knows an accept page', () => {
    expect(isAcceptPath('/invitations/accept/abc')).toBe(true);
    expect(isAcceptPath('/invitations/abc')).toBe(false);
    expect(isAcceptPath('/invitations/accept/')).toBe(false);
  });
});
