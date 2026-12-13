import { z } from 'zod';

/** An email address, normalized before every comparison and stored so: trimmed, lower case (FR-002). */
export const emailField = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const languageField = z.enum(['ar', 'en']);
