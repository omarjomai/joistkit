// One candidate: the "Add candidate" form and the detail page with "Hire".
import { CandidateInput, splitLanguages } from '@app/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { client, isNotFound, unwrap } from '../api/client';
import { ErrorText, Form, NotFound, PageTitle, TextField, useFieldErrors, type FieldErrors } from '../components/ui';
import { useT } from '../language';

const detailKey = (id: string) => ['candidates', 'detail', id] as const;

export function CandidateDetail() {
  const { id = '' } = useParams();
  const t = useT();
  const queryClient = useQueryClient();
  const candidate = useQuery({
    queryKey: detailKey(id),
    queryFn: async () => unwrap(await client.GET('/api/candidates/{id}', { params: { path: { id } } })),
    retry: false,
  });
  const hire = useMutation({
    mutationFn: async () => unwrap(await client.POST('/api/candidates/{id}/hire', { params: { path: { id } } })),
    onSuccess: (hired) => {
      queryClient.setQueryData(detailKey(id), hired);
      void queryClient.invalidateQueries({ queryKey: ['candidates', 'list'] });
    },
  });

  if (candidate.isPending) return null;
  if (isNotFound(candidate.error)) return <NotFound />;
  if (!candidate.data) return <ErrorText error={candidate.error} />;
  const c = candidate.data;
  const rows: [string, string][] = [
    [t('nationality'), c.nationality],
    [t('age'), String(c.age)],
    [t('yearsOfExperience'), String(c.yearsOfExperience)],
    [t('languages'), c.languages.join(', ')],
    [t('monthlySalary'), String(c.monthlySalary)],
    [t('status'), t(c.status)],
  ];

  return (
    <>
      <PageTitle
        actions={
          c.status !== 'hired' && (
            <button type="button" className="btn" disabled={hire.isPending} onClick={() => hire.mutate()}>
              {t('hire')}
            </button>
          )
        }
      >
        {c.fullName}
      </PageTitle>
      <ErrorText error={hire.error} />
      <dl className="grid max-w-lg grid-cols-[10rem_1fr] gap-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-medium text-slate-600">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8">
        <Link to="/candidates" className="text-sm text-teal-700 underline">
          {t('backToCandidates')}
        </Link>
      </p>
    </>
  );
}

const EMPTY = { fullName: '', nationality: '', age: '', yearsOfExperience: '', languages: '', monthlySalary: '' };
type CandidateForm = typeof EMPTY;

const toNumber = (text: string): number | undefined => (text.trim() === '' ? undefined : Number(text));

const toInput = (form: CandidateForm) => ({
  fullName: form.fullName,
  nationality: form.nationality,
  age: toNumber(form.age),
  yearsOfExperience: toNumber(form.yearsOfExperience),
  languages: splitLanguages(form.languages),
  monthlySalary: toNumber(form.monthlySalary),
});

/** New candidates are Available; after saving, the list shows them. */
export function AddCandidate() {
  const t = useT();
  const toFieldErrors = useFieldErrors();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: async (input: CandidateInput) => unwrap(await client.POST('/api/candidates', { body: input })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['candidates'] });
      void navigate('/candidates');
    },
  });
  const set = (key: keyof CandidateForm) => (value: string) => setForm({ ...form, [key]: value });

  return (
    <>
      <PageTitle>{t('addCandidate')}</PageTitle>
      <Form
        onSubmit={() => {
          const parsed = CandidateInput.safeParse(toInput(form));
          setErrors(parsed.success ? {} : toFieldErrors(parsed.error));
          if (parsed.success) save.mutate(parsed.data);
        }}
      >
        <TextField label={t('fullName')} value={form.fullName} onChange={set('fullName')} error={errors.fullName} />
        <TextField label={t('nationality')} value={form.nationality} onChange={set('nationality')} error={errors.nationality} />
        <TextField label={t('age')} type="number" value={form.age} onChange={set('age')} error={errors.age} />
        <TextField label={t('yearsOfExperience')} type="number" value={form.yearsOfExperience} onChange={set('yearsOfExperience')} error={errors.yearsOfExperience} />
        <TextField label={t('languages')} hint={t('languagesHint')} value={form.languages} onChange={set('languages')} error={errors.languages} />
        <TextField label={t('monthlySalary')} type="number" value={form.monthlySalary} onChange={set('monthlySalary')} error={errors.monthlySalary} />
        <ErrorText error={save.error} />
        <div className="flex gap-3">
          <button type="submit" className="btn" disabled={save.isPending}>
            {t('save')}
          </button>
          <Link to="/candidates" className="btn-secondary">
            {t('cancel')}
          </Link>
        </div>
      </Form>
    </>
  );
}
