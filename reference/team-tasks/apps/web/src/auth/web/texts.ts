// Texts shared by the auth pages, in both languages (spec 006 FR-018, contracts/screens.md).
import type { Text } from '@joistkit/web-primitives';

export const labels = {
  name: { en: 'Your name', ar: 'اسمك' },
  email: { en: 'Email address', ar: 'البريد الإلكتروني' },
  password: { en: 'Password (12 to 128 characters)', ar: 'كلمة المرور (من 12 إلى 128 حرفًا)' },
  currentPassword: { en: 'Password', ar: 'كلمة المرور' },
  language: { en: 'Language', ar: 'اللغة' },
  organizationName: { en: 'Organization name', ar: 'اسم المنظمة' },
} satisfies Record<string, Text>;

export const languageOptions = [
  { value: 'en', label: { en: 'English', ar: 'الإنجليزية' } },
  { value: 'ar', label: { en: 'Arabic', ar: 'العربية' } },
] as const;

export const accountExists: Text = { en: 'An account with this email already exists.', ar: 'يوجد حساب بهذا البريد الإلكتروني بالفعل.' };

/** Why the two states never occur on a form (it loads nothing before it is sent). */
export const formLoadsNothing = 'A form loads nothing before it is sent.';
/** Why no-permission never occurs on the public auth forms. */
export const publicOperation = 'A public operation: never refused as not permitted (a cross-site request carries no session cookie of this page).';

/** What both sign-up pages share: the account's fields, the button, the refusal text, the states. */
export const signUpForm = {
  operation: '/api/auth/sign-up',
  accountFields: {
    name: { label: labels.name },
    email: { label: labels.email },
    password: { label: labels.password, control: 'password', newPassword: true },
    language: { label: labels.language, control: 'choice', options: languageOptions },
  },
  submit: { en: 'Sign up', ar: 'إنشاء الحساب' },
  refusals: { conflict: accountExists },
  notApplicable: { loading: formLoadsNothing, empty: formLoadsNothing, 'no-permission': publicOperation },
} as const;
