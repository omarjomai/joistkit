import { VolunteerInput, type Volunteer, type VolunteerStatus } from '@app/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { client, isNotFound, unwrap } from '../api/client';
import { ErrorText, Field, fieldErrors, Form, NotFound, PageTitle, SelectField, TextField, type FieldErrors } from '../components/ui';
import { useCan } from '../session';

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
] as const satisfies readonly { value: VolunteerStatus; label: string }[];

const statusLabel = (status: VolunteerStatus): string => (status === 'active' ? 'Active' : 'Inactive');

function useDeleteVolunteer(onDone: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => unwrap(await client.DELETE('/api/volunteers/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      onDone();
    },
  });
}

export function VolunteerList() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const can = useCan();
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);
  const volunteers = useQuery({
    queryKey: ['volunteers', query],
    queryFn: async () => unwrap(await client.GET('/api/volunteers', { params: { query: query ? { search: query } : {} } })).items,
  });
  const remove = useDeleteVolunteer(() => {});

  return (
    <>
      <PageTitle
        actions={
          can('volunteers.write') && (
            <Link to="/volunteers/new" className="btn">
              Add volunteer
            </Link>
          )
        }
      >
        Volunteers
      </PageTitle>
      <div className="mb-4 max-w-sm">
        <Field label="Search">{(id) => <input id={id} type="search" className="input" value={search} onChange={(e) => setSearch(e.target.value)} />}</Field>
      </div>
      <ErrorText error={volunteers.error ?? remove.error} />
      {volunteers.data && volunteers.data.length === 0 && <p className="text-slate-600">{query ? 'No volunteer matches this search.' : 'No volunteers yet.'}</p>}
      {volunteers.data && volunteers.data.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>Full name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Status</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {volunteers.data.map((v) => (
              <tr key={v.id}>
                <td>
                  <Link to={`/volunteers/${v.id}`} className="text-teal-800 underline">
                    {v.fullName}
                  </Link>
                </td>
                <td>{v.email}</td>
                <td>{v.phone}</td>
                <td>{statusLabel(v.status)}</td>
                <td className="flex justify-end gap-2">
                  {can('volunteers.write') && (
                    <Link to={`/volunteers/${v.id}/edit`} className="btn-secondary">
                      Edit
                    </Link>
                  )}
                  {can('volunteers.delete') && (
                    <button type="button" className="btn-danger" onClick={() => remove.mutate(v.id)}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function useVolunteer(id: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['volunteers', 'detail', id],
    queryFn: async () => unwrap(await client.GET('/api/volunteers/{id}', { params: { path: { id } } })),
    retry: false,
  });
}

export function VolunteerDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const can = useCan();
  const volunteer = useVolunteer(id);
  const remove = useDeleteVolunteer(() => void navigate('/volunteers'));

  if (volunteer.isPending) return null;
  if (isNotFound(volunteer.error)) return <NotFound />;
  if (!volunteer.data) return <ErrorText error={volunteer.error} />;
  const v = volunteer.data;
  const rows: [string, string | null][] = [
    ['Email', v.email],
    ['Phone', v.phone],
    ['Skills', v.skills],
    ['Status', statusLabel(v.status)],
  ];

  return (
    <>
      <PageTitle
        actions={
          <>
            {can('volunteers.write') && (
              <Link to={`/volunteers/${v.id}/edit`} className="btn-secondary">
                Edit
              </Link>
            )}
            {can('volunteers.delete') && (
              <button type="button" className="btn-danger" onClick={() => remove.mutate(v.id)}>
                Delete
              </button>
            )}
          </>
        }
      >
        {v.fullName}
      </PageTitle>
      <ErrorText error={remove.error} />
      <dl className="grid max-w-lg grid-cols-[8rem_1fr] gap-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-medium text-slate-600">{label}</dt>
            <dd>{value || '—'}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8">
        <Link to="/volunteers" className="text-sm text-teal-700 underline">
          Back to volunteers
        </Link>
      </p>
    </>
  );
}

const EMPTY: VolunteerInput = { fullName: '', email: '', phone: '', skills: '', status: 'active' };

const toForm = (v: Volunteer): VolunteerInput => ({ fullName: v.fullName, email: v.email ?? '', phone: v.phone ?? '', skills: v.skills ?? '', status: v.status });

export function VolunteerForm({ mode }: { mode: 'create' | 'edit' }) {
  const { id = '' } = useParams();
  const existing = useVolunteer(id, mode === 'edit');
  if (mode === 'create') return <VolunteerFormBody initial={EMPTY} />;
  if (existing.isPending) return null;
  if (isNotFound(existing.error)) return <NotFound />;
  if (!existing.data) return <ErrorText error={existing.error} />;
  return <VolunteerFormBody initial={toForm(existing.data)} id={existing.data.id} />;
}

function VolunteerFormBody({ initial, id }: { initial: VolunteerInput; id?: string }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: async (input: VolunteerInput) =>
      unwrap(
        id
          ? await client.PATCH('/api/volunteers/{id}', { params: { path: { id } }, body: input })
          : await client.POST('/api/volunteers', { body: input }),
      ),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      void navigate(`/volunteers/${saved.id}`);
    },
  });
  const set = (key: 'fullName' | 'email' | 'phone' | 'skills') => (value: string) => setForm({ ...form, [key]: value });

  return (
    <>
      <PageTitle>{id ? 'Edit volunteer' : 'Add volunteer'}</PageTitle>
      <Form
        onSubmit={() => {
          const parsed = VolunteerInput.safeParse(form);
          setErrors(parsed.success ? {} : fieldErrors(parsed.error));
          if (parsed.success) save.mutate(parsed.data);
        }}
      >
        <TextField label="Full name" value={form.fullName} onChange={set('fullName')} error={errors.fullName} />
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
        <TextField label="Phone" type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} />
        <TextField label="Skills" value={form.skills} onChange={set('skills')} error={errors.skills} />
        <SelectField label="Status" value={form.status} options={STATUS_OPTIONS} onChange={(status) => setForm({ ...form, status })} />
        <ErrorText error={save.error} />
        <div className="flex gap-3">
          <button type="submit" className="btn" disabled={save.isPending}>
            Save
          </button>
          <Link to={id ? `/volunteers/${id}` : '/volunteers'} className="btn-secondary">
            Cancel
          </Link>
        </div>
      </Form>
    </>
  );
}
