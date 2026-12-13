import { ActivityInput, type ActivityDetail as Activity } from '@app/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { client, isNotFound, unwrap } from '../api/client';
import { ErrorText, Field, fieldErrors, Form, NotFound, PageTitle, TextField, type FieldErrors } from '../components/ui';
import { useCan } from '../session';

export function ActivityList() {
  const can = useCan();
  const activities = useQuery({ queryKey: ['activities'], queryFn: async () => unwrap(await client.GET('/api/activities')).items });

  return (
    <>
      <PageTitle
        actions={
          can('activities.write') && (
            <Link to="/activities/new" className="btn">
              Add activity
            </Link>
          )
        }
      >
        Activities
      </PageTitle>
      <ErrorText error={activities.error} />
      {activities.data && activities.data.length === 0 && <p className="text-slate-600">No activities yet.</p>}
      {activities.data && activities.data.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Date</th>
              <th>Location</th>
              <th>Capacity</th>
            </tr>
          </thead>
          <tbody>
            {activities.data.map((a) => (
              <tr key={a.id}>
                <td>
                  <Link to={`/activities/${a.id}`} className="text-teal-800 underline">
                    {a.title}
                  </Link>
                </td>
                <td>{a.date}</td>
                <td>{a.location}</td>
                <td>
                  {a.assignedCount} / {a.capacity} {a.full && <span className="badge">Full</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function useActivity(id: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['activities', 'detail', id],
    queryFn: async () => unwrap(await client.GET('/api/activities/{id}', { params: { path: { id } } })),
    retry: false,
  });
}

export function ActivityDetail() {
  const { id = '' } = useParams();
  const can = useCan();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const activity = useActivity(id);
  const [volunteerId, setVolunteerId] = useState('');
  const refresh = (detail?: Activity) => {
    if (detail) queryClient.setQueryData(['activities', 'detail', id], detail);
    else void queryClient.invalidateQueries({ queryKey: ['activities', 'detail', id] });
    void queryClient.invalidateQueries({ queryKey: ['activities'], exact: true });
  };
  const assign = useMutation({
    mutationFn: async (vid: string) => unwrap(await client.POST('/api/activities/{id}/volunteers', { params: { path: { id } }, body: { volunteerId: vid } })),
    onSuccess: (detail) => {
      setVolunteerId('');
      refresh(detail);
    },
  });
  const unassign = useMutation({
    mutationFn: async (vid: string) => unwrap(await client.DELETE('/api/activities/{id}/volunteers/{volunteerId}', { params: { path: { id, volunteerId: vid } } })),
    onSuccess: () => refresh(),
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await client.DELETE('/api/activities/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['activities'] });
      void navigate('/activities');
    },
  });

  if (activity.isPending) return null;
  if (isNotFound(activity.error)) return <NotFound />;
  if (!activity.data) return <ErrorText error={activity.error} />;
  const a = activity.data;
  const editor = can('activities.write');
  const selected = volunteerId || a.assignable[0]?.id || '';

  return (
    <>
      <PageTitle
        actions={
          editor && (
            <>
              <Link to={`/activities/${a.id}/edit`} className="btn-secondary">
                Edit
              </Link>
              <button type="button" className="btn-danger" onClick={() => remove.mutate()}>
                Delete
              </button>
            </>
          )
        }
      >
        {a.title}
      </PageTitle>
      <dl className="grid max-w-lg grid-cols-[8rem_1fr] gap-y-2 text-sm">
        <dt className="font-medium text-slate-600">Date</dt>
        <dd>{a.date}</dd>
        <dt className="font-medium text-slate-600">Location</dt>
        <dd>{a.location}</dd>
        <dt className="font-medium text-slate-600">Capacity</dt>
        <dd>
          {a.assignedCount} / {a.capacity} {a.full && <span className="badge">Full</span>}
        </dd>
      </dl>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Assigned volunteers</h2>
      <ErrorText error={assign.error ?? unassign.error ?? remove.error} />
      {a.assigned.length === 0 ? (
        <p className="text-slate-600">No volunteers assigned yet.</p>
      ) : (
        <ul className="max-w-lg divide-y divide-slate-100 rounded-md border border-slate-200 bg-white">
          {a.assigned.map((v) => (
            <li key={v.id} className="flex items-center justify-between px-3 py-2 text-sm">
              <span>{v.fullName}</span>
              {editor && (
                <button type="button" className="btn-danger" onClick={() => unassign.mutate(v.id)}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {editor && !a.full && a.assignable.length > 0 && (
        <div className="mt-6 flex max-w-lg items-end gap-3">
          <div className="flex-1">
            <Field label="Assign volunteer">
              {(fid) => (
                <select id={fid} className="input" value={selected} onChange={(e) => setVolunteerId(e.target.value)}>
                  {a.assignable.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.fullName}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <button type="button" className="btn" disabled={assign.isPending || !selected} onClick={() => assign.mutate(selected)}>
            Assign volunteer
          </button>
        </div>
      )}
      <p className="mt-8">
        <Link to="/activities" className="text-sm text-teal-700 underline">
          Back to activities
        </Link>
      </p>
    </>
  );
}

interface ActivityForm {
  title: string;
  date: string;
  location: string;
  capacity: string;
}

const EMPTY: ActivityForm = { title: '', date: '', location: '', capacity: '' };

export function ActivityFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { id = '' } = useParams();
  const existing = useActivity(id, mode === 'edit');
  if (mode === 'create') return <ActivityFormBody initial={EMPTY} />;
  if (existing.isPending) return null;
  if (isNotFound(existing.error)) return <NotFound />;
  if (!existing.data) return <ErrorText error={existing.error} />;
  const a = existing.data;
  return <ActivityFormBody id={a.id} initial={{ title: a.title, date: a.date, location: a.location, capacity: String(a.capacity) }} />;
}

function ActivityFormBody({ initial, id }: { initial: ActivityForm; id?: string }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: async (input: ActivityInput) =>
      unwrap(id ? await client.PATCH('/api/activities/{id}', { params: { path: { id } }, body: input }) : await client.POST('/api/activities', { body: input })),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['activities'] });
      void navigate(`/activities/${saved.id}`);
    },
  });
  const set = (key: keyof ActivityForm) => (value: string) => setForm({ ...form, [key]: value });

  return (
    <>
      <PageTitle>{id ? 'Edit activity' : 'Add activity'}</PageTitle>
      <Form
        onSubmit={() => {
          const parsed = ActivityInput.safeParse({ ...form, capacity: form.capacity.trim() === '' ? Number.NaN : Number(form.capacity) });
          setErrors(parsed.success ? {} : fieldErrors(parsed.error));
          if (parsed.success) save.mutate(parsed.data);
        }}
      >
        <TextField label="Title" value={form.title} onChange={set('title')} error={errors.title} />
        <TextField label="Date" type="date" value={form.date} onChange={set('date')} error={errors.date} />
        <TextField label="Location" value={form.location} onChange={set('location')} error={errors.location} />
        <TextField label="Capacity" type="number" value={form.capacity} onChange={set('capacity')} error={errors.capacity} />
        <ErrorText error={save.error} />
        <div className="flex gap-3">
          <button type="submit" className="btn" disabled={save.isPending}>
            Save
          </button>
          <Link to={id ? `/activities/${id}` : '/activities'} className="btn-secondary">
            Cancel
          </Link>
        </div>
      </Form>
    </>
  );
}
