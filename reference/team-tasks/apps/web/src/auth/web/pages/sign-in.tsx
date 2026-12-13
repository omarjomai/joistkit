import { defineFormPage } from '@joistkit/web-primitives';
import { nextPath } from '../next-path.js';
import { formLoadsNothing, labels, publicOperation } from '../texts.js';

/** Sign in; returns to the page in `?next=` (FR-019). A refusal never says which part was wrong (FR-003). */
export const signInPage = defineFormPage({
  id: 'auth.sign-in',
  path: '/sign-in',
  title: { en: 'Sign in', ar: 'تسجيل الدخول' },
  operation: '/api/auth/sign-in',
  fields: {
    email: { label: labels.email },
    password: { label: labels.currentPassword, control: 'password' },
  },
  submit: { en: 'Sign in', ar: 'تسجيل الدخول' },
  then: () => nextPath(),
  refusals: { unauthenticated: { en: 'The email or password is wrong.', ar: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' } },
  notApplicable: { loading: formLoadsNothing, empty: formLoadsNothing, 'no-permission': publicOperation },
});
