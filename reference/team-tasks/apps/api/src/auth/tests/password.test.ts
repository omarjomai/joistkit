// Spec 006 research R2 and review F4: at most 4 password hashes run at once (about 128 MiB each),
// also when hashes finish together and new callers arrive meanwhile; every caller gets its answer.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hashesRunning, hashPassword, passwordHashing, verifyPassword } from '../server/password.js';

afterEach(() => vi.restoreAllMocks());

describe('the password hash limit', () => {
  it('never runs more than 4 derivations at once, and finishes every call', async () => {
    const pending: (() => void)[] = [];
    let inFlight = 0;
    let most = 0;
    vi.spyOn(passwordHashing, 'derive').mockImplementation(
      () =>
        new Promise<Buffer>((resolve) => {
          inFlight++;
          most = Math.max(most, inFlight);
          pending.push(() => {
            inFlight--;
            resolve(Buffer.alloc(64));
          });
        }),
    );
    const tick = () => new Promise((r) => setTimeout(r, 0));
    const calls = Array.from({ length: 6 }, (_, i) => hashPassword(`password-${i}`));
    await tick();
    expect(inFlight).toBe(4);
    // Two finish in the same tick while new callers arrive.
    pending.shift()?.();
    pending.shift()?.();
    calls.push(hashPassword('late-1'), hashPassword('late-2'));
    await tick();
    expect(inFlight).toBeLessThanOrEqual(4);
    while (pending.length > 0) {
      pending.splice(0).forEach((done) => done());
      await tick();
      expect(inFlight).toBeLessThanOrEqual(4);
    }
    expect(await Promise.all(calls)).toHaveLength(8);
    expect(most).toBe(4);
    expect(hashesRunning()).toBe(0);
  });

  it('a stored hash verifies its own password only (real scrypt)', async () => {
    const stored = await hashPassword('a-long-password-1');
    expect(await verifyPassword('a-long-password-1', stored)).toBe(true);
    expect(await verifyPassword('a-long-password-2', stored)).toBe(false);
  });
});
