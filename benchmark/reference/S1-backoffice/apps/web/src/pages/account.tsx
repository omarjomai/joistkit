// Landing, sign-up, sign-in and accepting an invitation.
import { AcceptInvitationInput, roleLabels, SignInInput, SignUpInput } from '@app/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { client, unwrap } from '../api/client';
import { ErrorText, fieldErrors, Form, TextField, type FieldErrors } from '../components/ui';
import { useMe, useSetMe } from '../session';

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-16 text-slate-900">
      <div className="mx-auto max-w-md rounded-lg border border-slate-200 bg-white p-8 shadow-sm">{children}</div>
    </div>
  );
}

export function Landing() {
  const { data: me, isPending } = useMe();
  if (isPending) return null;
  if (me) return <Navigate to="/volunteers" replace />;
  return (
    <Centered>
      <h1 className="text-2xl font-semibold">Association back office</h1>
      <p className="mt-2 text-slate-600">Keep your volunteers, activities and team in one place.</p>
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
  const [errors, setErrors] = useState<FieldErrors>({});
  const setMe = useSetMe();
  const navigate = useNavigate();
  const submit = useMutation({
    mutationFn: async (input: SignUpInput) => unwrap(await client.POST('/api/auth/signup', { body: input })),
    onSuccess: (me) => {
      setMe(me);
      void navigate('/volunteers');
    },
  });
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value });

  return (
    <Centered>
      <h1 className="mb-6 text-2xl font-semibold">Sign up</h1>
      <Form
        onSubmit={() => {
          const parsed = SignUpInput.safeParse(form);
          setErrors(parsed.success ? {} : fieldErrors(parsed.error));
          if (parsed.success) submit.mutate(parsed.data);
        }}
      >
        <TextField label="Name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <TextField label="Password" type="password" value={form.password} onChange={set('password')} error={errors.password} autoComplete="new-password" />
        <TextField label="Organization name" value={form.organizationName} onChange={set('organizationName')} error={errors.organizationName} />
        <ErrorText error={submit.error} />
        <button type="submit" className="btn" disabled={submit.isPending}>
          Create account
        </button>
      </Form>
      <p className="mt-6 text-sm text-slate-600">
        Already registered? <Link to="/signin" className="text-teal-700 underline">Sign in</Link>
      </p>
    </Centered>
  );
}

export function SignIn() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const setMe = useSetMe();
  const navigate = useNavigate();
  const submit = useMutation({
    mutationFn: async (input: SignInInput) => unwrap(await client.POST('/api/auth/signin', { body: input })),
    onSuccess: (me) => {
      setMe(me);
      void navigate('/volunteers');
    },
  });

  return (
    <Centered>
      <h1 className="mb-6 text-2xl font-semibold">Sign in</h1>
      <Form
        onSubmit={() => {
          const parsed = SignInInput.safeParse(form);
          setErrors(parsed.success ? {} : fieldErrors(parsed.error));
          if (parsed.success) submit.mutate(parsed.data);
        }}
      >
        <TextField label="Email" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} error={errors.email} autoComplete="email" />
        <TextField label="Password" type="password" value={form.password} onChange={(password) => setForm({ ...form, password })} error={errors.password} autoComplete="current-password" />
        <ErrorText error={submit.error} />
        <button type="submit" className="btn" disabled={submit.isPending}>
          Sign in
        </button>
      </Form>
    </Centered>
  );
}

export function AcceptInvitation() {
  const { token = '' } = useParams();
  const [form, setForm] = useState({ name: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const setMe = useSetMe();
  const navigate = useNavigate();
  const lookup = useQuery({
    queryKey: ['invitation', token],
    queryFn: async () => unwrap(await client.GET('/api/invitations/by-token/{token}', { params: { path: { token } } })),
  });
  const accept = useMutation({
    mutationFn: async (input: AcceptInvitationInput) =>
      unwrap(await client.POST('/api/invitations/by-token/{token}/accept', { params: { path: { token } }, body: input })),
    onSuccess: (me) => {
      setMe(me);
      void navigate('/volunteers');
    },
  });

  if (lookup.isPending) return null;
  const invitation = lookup.data;
  if (!invitation || invitation.status === 'expired') {
    return (
      <Centered>
        <h1 className="text-2xl font-semibold">Invitation expired</h1>
        <p className="mt-2 text-slate-600">This invitation link was already used, revoked, or is too old. Ask for a new one.</p>
      </Centered>
    );
  }

  return (
    <Centered>
      <h1 className="text-2xl font-semibold">Join {invitation.organizationName}</h1>
      <p className="mb-6 mt-2 text-slate-600">
        You are invited as {roleLabels[invitation.role]} with {invitation.email}.
      </p>
      <Form
        onSubmit={() => {
          const parsed = AcceptInvitationInput.safeParse(form);
          setErrors(parsed.success ? {} : fieldErrors(parsed.error));
          if (parsed.success) accept.mutate(parsed.data);
        }}
      >
        <TextField label="Name" value={form.name} onChange={(name) => setForm({ ...form, name })} error={errors.name} autoComplete="name" />
        <TextField label="Password" type="password" value={form.password} onChange={(password) => setForm({ ...form, password })} error={errors.password} autoComplete="new-password" />
        <ErrorText error={accept.error} />
        <button type="submit" className="btn" disabled={accept.isPending}>
          Accept invitation
        </button>
      </Form>
    </Centered>
  );
}
