// Zod schemas shared by the server (validation, OpenAPI) and the web forms.
import { z } from 'zod';

/** Sign-up creates an agency and its owner; only owners exist until staff accounts are added. */
export const Role = z.enum(['owner']);
export type Role = z.infer<typeof Role>;

/** Language of the screens, kept on the user. */
export const Language = z.enum(['en', 'ar']);
export type Language = z.infer<typeof Language>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// `abort` stops at a too-long value, so the pattern never runs on long input (it is slow on some).
export const Email = z.string().trim().toLowerCase().max(254, { abort: true }).regex(EMAIL_PATTERN, 'Enter a valid email address');
const Name = z.string().trim().min(1, 'Required').max(120);
const Password = z.string().min(8, 'Use at least 8 characters').max(200);
const Id = z.uuid();
const Timestamp = z.iso.datetime();

// --- Accounts ---------------------------------------------------------------------------------

export const SignUpInput = z.object({
  name: Name,
  email: Email,
  password: Password,
  organizationName: z.string().trim().min(1, 'Required').max(120),
});
export type SignUpInput = z.infer<typeof SignUpInput>;

export const SignInInput = z.object({ email: Email, password: z.string().min(1, 'Required') });
export type SignInInput = z.infer<typeof SignInInput>;

export const Me = z.object({
  user: z.object({ id: Id, name: z.string(), email: z.string(), language: Language }),
  organization: z.object({ id: Id, name: z.string() }),
  role: Role,
});
export type Me = z.infer<typeof Me>;

export const PreferencesInput = z.object({ language: Language });
export type PreferencesInput = z.infer<typeof PreferencesInput>;

// --- Candidates -------------------------------------------------------------------------------

export const CandidateStatus = z.enum(['available', 'reserved', 'hired']);
export type CandidateStatus = z.infer<typeof CandidateStatus>;

/** Statuses a bulk action can set; hiring is done one candidate at a time. */
export const BulkStatus = z.enum(['available', 'reserved']);
export type BulkStatus = z.infer<typeof BulkStatus>;

/** Hired candidates are placed with a family: bulk actions leave them alone. */
export const isSelectable = (status: CandidateStatus): boolean => status !== 'hired';

/** Splits what was typed in the Languages field ("Arabic, English") into a list. */
export function splitLanguages(text: string): string[] {
  return text.split(/[,،;]/).map((part) => part.trim()).filter(Boolean);
}

/** Drops repeated languages, ignoring case, and keeps the first spelling. */
function uniqueLanguages(languages: string[]): string[] {
  const seen = new Set<string>();
  return languages.filter((language) => {
    const key = language.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const wholeNumber = (min: number, max: number) => z.number().int().min(min).max(max);

export const CandidateInput = z.object({
  fullName: Name,
  nationality: z.string().trim().min(1, 'Required').max(60),
  age: wholeNumber(18, 70),
  yearsOfExperience: wholeNumber(0, 50),
  languages: z.array(z.string().trim().min(1, 'Required').max(40)).min(1, 'Required').max(10).transform(uniqueLanguages),
  monthlySalary: wholeNumber(1, 1_000_000),
});
export type CandidateInput = z.input<typeof CandidateInput>;

export const Candidate = z.object({
  id: Id,
  fullName: z.string(),
  nationality: z.string(),
  age: z.number().int(),
  yearsOfExperience: z.number().int(),
  languages: z.array(z.string()),
  monthlySalary: z.number().int(),
  status: CandidateStatus,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Candidate = z.infer<typeof Candidate>;

/** Optional text that counts as absent when blank. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);

/** Search and filters of the candidate list; they combine. Blank values mean "no filter". */
export const CandidateQuery = z.object({
  /** Part of the full name, any case. */
  search: optionalText(120),
  /** Whole nationality, any case. */
  nationality: optionalText(60),
  /** At least this many years of experience. */
  minExperience: z
    .union([z.literal(''), z.coerce.number().int().min(0).max(50)])
    .optional()
    .transform((value) => (value === '' ? undefined : value)),
  status: z
    .union([z.literal(''), CandidateStatus])
    .optional()
    .transform((value) => value || undefined),
});
export type CandidateQuery = z.input<typeof CandidateQuery>;
export type CandidateFilters = z.output<typeof CandidateQuery>;

export const CandidateList = z.object({ items: z.array(Candidate) });
export type CandidateList = z.infer<typeof CandidateList>;

export const BulkStatusInput = z.object({ ids: z.array(Id).min(1).max(500), status: BulkStatus });
export type BulkStatusInput = z.infer<typeof BulkStatusInput>;

/** Hired candidates among the selected ones are skipped. */
export const BulkStatusResult = z.object({ updated: z.number().int(), skipped: z.number().int() });
export type BulkStatusResult = z.infer<typeof BulkStatusResult>;
