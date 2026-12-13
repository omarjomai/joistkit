import { InviteInput, roleLabels, type InvitableRole } from '@app/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { client, unwrap } from '../api/client';
import { ErrorText, fieldErrors, Form, PageTitle, SelectField, TextField, type FieldErrors } from '../components/ui';
import { useCan } from '../session';

const ROLE_OPTIONS = [
  { value: 'coordinator', label: 'Coordinator' },
  { value: 'viewer', label: 'Viewer' },
] as const satisfies readonly { value: InvitableRole; label: string }[];

export function Members() {
  const can = useCan();
  const queryClient = useQueryClient();
  const overview = useQuery({ queryKey: ['members'], queryFn: async () => unwrap(await client.GET('/api/members')) });
  const revoke = useMutation({
    mutationFn: async (id: string) => unwrap(await client.DELETE('/api/invitations/{id}', { params: { path: { id } } })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['members'] }),
  });

  return (
    <>
      <PageTitle
        actions={
          can('members.invite') && (
            <Link to="/members/invite" className="btn">
              Invite member
            </Link>
          )
        }
      >
        Members
      </PageTitle>
      <ErrorText error={overview.error ?? revoke.error} />
      {overview.data && (
        <>
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {overview.data.members.map((m) => (
                <tr key={m.id}>
                  <td>{m.name}</td>
                  <td>{m.email}</td>
                  <td>{roleLabels[m.role]}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 className="mb-3 mt-10 text-lg font-semibold">Pending invitations</h2>
          {overview.data.invitations.length === 0 ? (
            <p className="text-slate-600">No pending invitations.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {overview.data.invitations.map((i) => (
                  <tr key={i.id}>
                    <td>{i.email}</td>
                    <td>{roleLabels[i.role]}</td>
                    <td>
                      <span className="badge">Pending</span>
                    </td>
                    <td className="text-end">
                      {can('members.invite') && (
                        <button type="button" className="btn-danger" onClick={() => revoke.mutate(i.id)}>
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </>
  );
}

export function InviteMember() {
  const [form, setForm] = useState<InviteInput>({ email: '', role: 'coordinator' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const invite = useMutation({
    mutationFn: async (input: InviteInput) => unwrap(await client.POST('/api/invitations', { body: input })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['members'] });
      void navigate('/members');
    },
  });

  return (
    <>
      <PageTitle>Invite member</PageTitle>
      <Form
        onSubmit={() => {
          const parsed = InviteInput.safeParse(form);
          setErrors(parsed.success ? {} : fieldErrors(parsed.error));
          if (parsed.success) invite.mutate(parsed.data);
        }}
      >
        <TextField label="Email" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} error={errors.email} />
        <SelectField label="Role" value={form.role} options={ROLE_OPTIONS} onChange={(role) => setForm({ ...form, role })} />
        <ErrorText error={invite.error} />
        <div className="flex gap-3">
          <button type="submit" className="btn" disabled={invite.isPending}>
            Send invitation
          </button>
          <Link to="/members" className="btn-secondary">
            Cancel
          </Link>
        </div>
      </Form>
    </>
  );
}
