// The candidates list: search, filters and bulk status changes.
import { CandidateQuery, CandidateStatus, isSelectable, type BulkStatus, type BulkStatusResult, type Candidate, type CandidateFilters } from '@app/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router';
import { client, unwrap } from '../api/client';
import { ErrorText, Field, Form, PageTitle, SelectField, TextField, useFieldErrors, type FieldErrors } from '../components/ui';
import { useT } from '../language';

interface FilterForm {
  nationality: string;
  minExperience: string;
  status: CandidateStatus | '';
}

const NO_FILTERS: FilterForm = { nationality: '', minExperience: '', status: '' };
const ALL: CandidateFilters = CandidateQuery.parse({});
const SEARCH_DELAY_MS = 250;

/** Search applies while typing (Enter applies it at once); filters apply with "Apply filters". */
export function CandidateList() {
  const t = useT();
  const toFieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [searched, setSearched] = useState('');
  const [draft, setDraft] = useState<FilterForm>(NO_FILTERS);
  const [filters, setFilters] = useState<CandidateFilters>(ALL);
  const [filterErrors, setFilterErrors] = useState<FieldErrors>({});
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [result, setResult] = useState<BulkStatusResult | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearched(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const query = { ...filters, search: searched || undefined };
  const list = useQuery({
    queryKey: ['candidates', 'list', query],
    queryFn: async () => unwrap(await client.GET('/api/candidates', { params: { query } })).items,
    placeholderData: keepPreviousData,
  });
  const items = list.data ?? [];
  // Only what is on screen and can still change is selected: a candidate that turns out Hired
  // after a refresh drops out of the selection.
  const selectedIds = items.filter((c) => isSelectable(c.status) && selected.has(c.id)).map((c) => c.id);

  const bulk = useMutation({
    mutationFn: async (status: BulkStatus) => unwrap(await client.POST('/api/candidates/bulk-status', { body: { ids: selectedIds, status } })),
    onMutate: () => setResult(null),
    onSuccess: (outcome) => {
      setResult(outcome);
      void queryClient.invalidateQueries({ queryKey: ['candidates'] });
    },
  });

  const toggle = (id: string, on: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const applyFilters = () => {
    const parsed = CandidateQuery.safeParse(draft);
    setFilterErrors(parsed.success ? {} : toFieldErrors(parsed.error));
    if (parsed.success) setFilters(parsed.data);
  };

  // "Clear filters" shows every candidate again, so it empties the search too.
  const clearFilters = () => {
    setSearch('');
    setSearched('');
    setDraft(NO_FILTERS);
    setFilters(ALL);
    setFilterErrors({});
  };

  const statusOptions = [{ value: '' as const, label: t('anyStatus') }, ...CandidateStatus.options.map((status) => ({ value: status, label: t(status) }))];

  return (
    <>
      <PageTitle
        actions={
          <Link to="/candidates/new" className="btn">
            {t('addCandidate')}
          </Link>
        }
      >
        {t('candidates')}
      </PageTitle>

      <div className="mb-6 grid gap-4 lg:grid-cols-[18rem_1fr]">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setSearched(search.trim());
          }}
        >
          <Field label={t('search')}>
            {({ id }) => <input id={id} type="search" className="input" value={search} onChange={(e) => setSearch(e.target.value)} />}
          </Field>
        </form>

        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">{t('filters')}</h2>
          <Form onSubmit={applyFilters} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <TextField label={t('nationality')} value={draft.nationality} onChange={(nationality) => setDraft({ ...draft, nationality })} error={filterErrors.nationality} />
              <TextField
                label={t('yearsOfExperience')}
                type="number"
                hint={t('minExperienceHint')}
                value={draft.minExperience}
                onChange={(minExperience) => setDraft({ ...draft, minExperience })}
                error={filterErrors.minExperience}
              />
              <SelectField label={t('status')} value={draft.status} options={statusOptions} onChange={(status) => setDraft({ ...draft, status })} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn">
                {t('applyFilters')}
              </button>
              <button type="button" className="btn-secondary" onClick={clearFilters}>
                {t('clearFilters')}
              </button>
            </div>
          </Form>
        </section>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-secondary" disabled={!selectedIds.length || bulk.isPending} onClick={() => bulk.mutate('reserved')}>
          {t('markAsReserved')}
        </button>
        <button type="button" className="btn-secondary" disabled={!selectedIds.length || bulk.isPending} onClick={() => bulk.mutate('available')}>
          {t('markAsAvailable')}
        </button>
        <span className="text-sm text-slate-600">{t('selectedCount', { count: selectedIds.length })}</span>
        <p role="status" className="text-sm font-medium text-teal-800">
          {result && t('bulkResult', { updated: result.updated, skipped: result.skipped })}
        </p>
      </div>

      <ErrorText error={list.error ?? bulk.error} />
      {list.data && items.length === 0 && <p className="text-slate-600">{query.search || Object.values(filters).some((v) => v !== undefined) ? t('noMatches') : t('noCandidates')}</p>}
      {items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th className="w-8">
                  <span className="sr-only">{t('selectionColumn')}</span>
                </th>
                <th>{t('fullName')}</th>
                <th>{t('nationality')}</th>
                <th>{t('age')}</th>
                <th>{t('yearsOfExperience')}</th>
                <th>{t('languages')}</th>
                <th>{t('monthlySalary')}</th>
                <th>{t('status')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((candidate) => (
                <CandidateRow key={candidate.id} candidate={candidate} selected={selected.has(candidate.id)} onToggle={(on) => toggle(candidate.id, on)} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function CandidateRow({ candidate: c, selected, onToggle }: { candidate: Candidate; selected: boolean; onToggle: (on: boolean) => void }) {
  const t = useT();
  const nameId = useId();
  const selectable = isSelectable(c.status);
  return (
    <tr>
      <td>
        {/* Hired candidates cannot be selected for bulk actions. */}
        <input
          type="checkbox"
          className="size-4 accent-teal-700"
          aria-label={t('select')}
          aria-describedby={nameId}
          checked={selectable && selected}
          disabled={!selectable}
          onChange={(e) => onToggle(e.target.checked)}
        />
      </td>
      <td>
        <Link id={nameId} to={`/candidates/${c.id}`} className="text-teal-800 underline">
          {c.fullName}
        </Link>
      </td>
      <td>{c.nationality}</td>
      <td>{c.age}</td>
      <td>{c.yearsOfExperience}</td>
      <td>{c.languages.join(', ')}</td>
      <td>{c.monthlySalary}</td>
      <td>{t(c.status)}</td>
    </tr>
  );
}
