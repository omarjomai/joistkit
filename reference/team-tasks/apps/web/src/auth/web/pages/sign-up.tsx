import { defineFormPage } from '@joistkit/web-primitives';
import { labels, signUpForm } from '../texts.js';

/** Sign up with a new organization (spec 006 Story 1, FR-001); lands in the organization. */
export const signUpPage = defineFormPage({
  id: 'auth.sign-up',
  path: '/sign-up',
  title: { en: 'Create your account and organization', ar: 'أنشئ حسابك ومنظمتك' },
  operation: signUpForm.operation,
  fields: { ...signUpForm.accountFields, organizationName: { label: labels.organizationName } },
  submit: signUpForm.submit,
  then: (output) => (output.organizationId ? `/organizations/${output.organizationId}` : '/'),
  refusals: signUpForm.refusals,
  notApplicable: signUpForm.notApplicable,
});
