// Password hashing (spec 006 research R2): scrypt from node:crypto with the OWASP parameters, a
// 16-byte random salt and a 64-byte key, stored as `scrypt$N$r$p$salt$hash` so the parameters can
// change later. Each hash needs about 128 MiB, so at most 4 run at once; further calls wait.
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const N = 2 ** 17;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;
const MAX_MEMORY = 256 * 1024 * 1024;
const MAX_CONCURRENT = 4;

/** The key derivation. An object, so the tests can count the calls (FR-003: the same work). */
export const passwordHashing = {
  derive(password: string, salt: Buffer, options: ScryptOptions & { N: number; r: number; p: number }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      scrypt(password, salt, KEY_LENGTH, { ...options, maxmem: MAX_MEMORY }, (err, key) => (err ? reject(err) : resolve(key)));
    });
  },
};

let running = 0;
const waiting: (() => void)[] = [];

/** Runs `fn` when one of the MAX_CONCURRENT slots is free; a finished call hands its slot to the next waiter. */
async function limited<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= MAX_CONCURRENT) await new Promise<void>((resolve) => waiting.push(resolve));
  else running++;
  try {
    return await fn();
  } finally {
    // Handing the slot over (rather than freeing it and letting the waiter take it later) means a
    // caller arriving in between cannot slip in: at most MAX_CONCURRENT hashes run at once.
    const next = waiting.shift();
    if (next !== undefined) next();
    else running--;
  }
}

/** How many hashes run now (for the tests). */
export const hashesRunning = (): number => running;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await limited(() => passwordHashing.derive(password, salt, { N, r: R, p: P }));
  return ['scrypt', N, R, P, salt.toString('base64url'), key.toString('base64url')].join('$');
}

/**
 * A stored hash that matches no password, with the current parameters: a sign-in for an unknown
 * email checks against it, so it does the same work as a wrong password (FR-003).
 */
export const UNKNOWN_USER_HASH = ['scrypt', N, R, P, Buffer.alloc(16).toString('base64url'), Buffer.alloc(KEY_LENGTH).toString('base64url')].join('$');

/** Whether the password matches the stored hash; one key derivation, compared in constant time. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || salt === undefined || hash === undefined) throw new Error('Unknown password hash format');
  const expected = Buffer.from(hash, 'base64url');
  const key = await limited(() => passwordHashing.derive(password, Buffer.from(salt, 'base64url'), { N: Number(n), r: Number(r), p: Number(p) }));
  return key.length === expected.length && timingSafeEqual(key, expected);
}
