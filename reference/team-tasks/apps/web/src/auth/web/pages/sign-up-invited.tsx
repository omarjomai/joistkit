import { defineFormPage } from '@joistkit/web-primitives';
import { nextPath } from '../next-path.js';
import { signUpForm } from '../texts.js';

/** Sign up from an invitation link: no organization name; returns to the accept page (FR-012). */
export const signUpInvitedPage = defineFormPage({
  id: 'auth.sign-up-invited',
  path: '/sign-up/invited',
  title: { en: 'Create your account to join', ar: 'أنشئ حسابك للانضمام' },
  operation: signUpForm.operation,
  fields: signUpForm.accountFields,
  submit: signUpForm.submit,
  then: () => nextPath(),
  refusals: signUpForm.refusals,
  notApplicable: signUpForm.notApplicable,
});
