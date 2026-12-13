import { AddMemberInput, roleLabels, type MemberRole } from '@app/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { client, unwrap } from '../api/client';
import { ErrorText, fieldErrors, Form, PageTitle, SelectField, TextField, type FieldErrors } from '../components/ui';

const ROLE_OPTIONS = [
  { value: 'auctioneer', label: 'Auctioneer' },
  { value: 'bidder', label: 'Bidder' },
] as const satisfies readonly { value: MemberRole; label: string }[];

export function Members() {
  const members = useQuery({ queryKey: ['members'], queryFn: async () => unwrap(await client.GET('/api/members')).items });

  return (
    <>
      <PageTitle
        actions={
          <Link to="/members/new" className="btn">
            Add member
          </Link>
        }
      >
        Members
      </PageTitle>
      <ErrorText error={members.error} />
      {members.data && (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>
                <span className="sr-only">Account</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {members.data.map((m) => (
              <tr key={m.id}>
                <td>{m.name}</td>
                <td>{m.email}</td>
                <td>{roleLabels[m.role]}</td>
                <td>{!m.passwordSet && <span className="badge">Waiting for password</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

export function AddMember() {
  const [form, setForm] = useState<AddMemberInput>({ name: '', email: '', role: 'auctioneer' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const add = useMutation({
    mutationFn: async (input: AddMemberInput) => unwrap(await client.POST('/api/members', { body: input })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['members'] });
      void navigate('/members');
    },
  });

  return (
    <>
      <PageTitle>Add member</PageTitle>
      <p className="mb-6 max-w-lg text-sm text-slate-600">They receive an email with a link to set their password, then sign in with this email.</p>
      <Form
        onSubmit={() => {
          const parsed = AddMemberInput.safeParse(form);
          setErrors(parsed.success ? {} : fieldErrors(parsed.error));
          if (parsed.success) add.mutate(parsed.data);
        }}
      >
        <TextField label="Name" value={form.name} onChange={(name) => setForm({ ...form, name })} error={errors.name} />
        <TextField label="Email" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} error={errors.email} />
        <SelectField label="Role" value={form.role} options={ROLE_OPTIONS} onChange={(role) => setForm({ ...form, role })} />
        <ErrorText error={add.error} />
        <div className="flex gap-3">
          <button type="submit" className="btn" disabled={add.isPending}>
            Save
          </button>
          <Link to="/members" className="btn-secondary">
            Cancel
          </Link>
        </div>
      </Form>
    </>
  );
}
