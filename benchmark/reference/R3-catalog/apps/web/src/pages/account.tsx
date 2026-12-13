// Landing, sign-up and sign-in. Signed-out screens are in English; the account labels are the
// common ones from STACK.md.
import { SignInInput, SignUpInput, type Me } from '@app/contracts';
import { useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import type { z } from 'zod';
import { client, unwrap } from '../api/client';
import { ErrorText, Form, TextField, useFieldErrors, type FieldErrors } from '../components/ui';
import { useMe, useSetMe } from '../session';

const HOME = '/candidates';

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-16 text-slate-900">
      <div className="mx-auto max-w-md rounded-lg border border-slate-200 bg-white p-8 shadow-sm">{children}</div>
    </div>
  );
}

/** Validates a form with its shared schema, then sends it; the user lands on the candidates. */
function useAccountForm<T>(schema: z.ZodType<T>, send: (input: T) => Promise<Me>) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const toFieldErrors = useFieldErrors();
  const setMe = useSetMe();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: send,
    onSuccess: (me) => {
      setMe(me);
      void navigate(HOME);
    },
  });
  const submit = (form: unknown) => {
    const parsed = schema.safeParse(form);
    setErrors(parsed.success ? {} : toFieldErrors(parsed.error));
    if (parsed.success) mutation.mutate(parsed.data);
  };
  return { errors, submit, mutation };
}

export function Landing() {
  const { data: me, isPending } = useMe();
  if (isPending) return null;
  if (me) return <Navigate to={HOME} replace />;
  return (
    <Centered>
      <h1 className="text-2xl font-semibold">Candidate catalog</h1>
      <p className="mt-2 text-slate-600">Keep your agency's candidate CVs current, find the right candidate fast, in English and Arabic.</p>
      <div className="mt-6 flex gap-3">
        <Link to="/signup" className="btn">
          Sign up
        </Link>
        <Link to="/signin" className="btn-secondary">
          Sign in
        </Link>
      </div>
    </Centered>
  );
}

export function SignUp() {
  const [form, setForm] = useState({ name: '', email: '', password: '', organizationName: '' });
  const { errors, submit, mutation } = useAccountForm(SignUpInput, async (input) => unwrap(await client.POST('/api/auth/signup', { body: input })));
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });

  return (
    <Centered>
      <h1 className="mb-6 text-2xl font-semibold">Sign up</h1>
      <Form onSubmit={() => submit(form)}>
        <TextField label="Name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <TextField label="Password" type="password" value={form.password} onChange={set('password')} error={errors.password} autoComplete="new-password" />
        <TextField label="Organization name" value={form.organizationName} onChange={set('organizationName')} error={errors.organizationName} autoComplete="organization" />
        <ErrorText error={mutation.error} />
        <button type="submit" className="btn" disabled={mutation.isPending}>
          Create account
        </button>
      </Form>
      <p className="mt-6 text-sm text-slate-600">
        Already registered?{' '}
        <Link to="/signin" className="text-teal-700 underline">
          Sign in
        </Link>
      </p>
    </Centered>
  );
}

export function SignIn() {
  const [form, setForm] = useState({ email: '', password: '' });
  const { errors, submit, mutation } = useAccountForm(SignInInput, async (input) => unwrap(await client.POST('/api/auth/signin', { body: input })));

  return (
    <Centered>
      <h1 className="mb-6 text-2xl font-semibold">Sign in</h1>
      <Form onSubmit={() => submit(form)}>
        <TextField label="Email" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} error={errors.email} autoComplete="email" />
        <TextField label="Password" type="password" value={form.password} onChange={(password) => setForm({ ...form, password })} error={errors.password} autoComplete="current-password" />
        <ErrorText error={mutation.error} />
        <button type="submit" className="btn" disabled={mutation.isPending}>
          Sign in
        </button>
      </Form>
    </Centered>
  );
}
