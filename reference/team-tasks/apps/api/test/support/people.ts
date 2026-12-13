// Test values for the module tests: unique emails and generated passwords (no fixed secret in the
// repository, spec 006 standing rules).
import { randomBytes } from 'node:crypto';

let n = 0;
/** A new email address, unique in the run; mixed case and spaces show normalization. */
export const newEmail = (label = 'person'): string => `${label}.${Date.now().toString(36)}.${++n}.${randomBytes(3).toString('hex')}@example.test`;
/** A password of the given length (default 16 characters). */
export const newPassword = (length = 16): string => randomBytes(length).toString('base64url').slice(0, length);
