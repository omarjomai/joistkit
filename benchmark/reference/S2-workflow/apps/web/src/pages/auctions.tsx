import { AuctionInput, AuctionStatus, BidInput, statusLabels, type AuctionDetail as Auction } from '@app/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { client, isNotFound, unwrap } from '../api/client';
import { ErrorText, fieldErrors, Form, NotFound, PageTitle, SelectField, TextAreaField, TextField, type FieldErrors } from '../components/ui';
import { useCan } from '../session';

const LIST_KEY = ['auctions', 'list'] as const;
const detailKey = (id: string) => ['auctions', 'detail', id] as const;
const formatTime = (iso: string): string => new Date(iso).toLocaleString();
const toNumber = (value: string): number => (value.trim() === '' ? Number.NaN : Number(value));

export function AuctionList() {
  const can = useCan();
  const [params, setParams] = useSearchParams();
  const parsed = AuctionStatus.safeParse(params.get('status'));
  const status = parsed.success ? parsed.data : undefined;
  const auctions = useQuery({
    queryKey: [...LIST_KEY, status ?? 'all'],
    queryFn: async () => unwrap(await client.GET('/api/auctions', { params: { query: { status } } })).items,
  });
  // Bidders never see drafts, so they get no Draft filter either.
  const statuses = AuctionStatus.options.filter((s) => s !== 'draft' || can('auctions.manage'));
  const filterOptions = [{ value: '', label: 'All' }, ...statuses.map((s) => ({ value: s, label: statusLabels[s] }))];

  return (
    <>
      <PageTitle
        actions={
          can('auctions.manage') && (
            <Link to="/auctions/new" className="btn">
              New auction
            </Link>
          )
        }
      >
        Auctions
      </PageTitle>
      <div className="mb-6 max-w-xs">
        <SelectField label="Status" value={status ?? ''} options={filterOptions} onChange={(value) => setParams(value ? { status: value } : {})} />
      </div>
      <ErrorText error={auctions.error} />
      {auctions.data && auctions.data.length === 0 && <p className="text-slate-600">No auctions here yet.</p>}
      {auctions.data && auctions.data.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Status</th>
              <th>Highest bid</th>
              <th>Ends at</th>
            </tr>
          </thead>
          <tbody>
            {auctions.data.map((a) => (
              <tr key={a.id}>
                <td>
                  <Link to={`/auctions/${a.id}`} className="text-teal-800 underline">
                    {a.title}
                  </Link>
                </td>
                <td>
                  <span className="badge">{statusLabels[a.status]}</span>
                </td>
                <td>{a.highestBid ?? '—'}</td>
                <td>{formatTime(a.endsAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

const MOVES = {
  publish: { label: 'Publish', from: 'draft', run: (id: string) => client.POST('/api/auctions/{id}/publish', { params: { path: { id } } }) },
  start: { label: 'Start', from: 'published', run: (id: string) => client.POST('/api/auctions/{id}/start', { params: { path: { id } } }) },
  close: { label: 'Close', from: 'live', run: (id: string) => client.POST('/api/auctions/{id}/close', { params: { path: { id } } }) },
} as const;

type Move = keyof typeof MOVES;

export function AuctionDetail() {
  const { id = '' } = useParams();
  const can = useCan();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | undefined>();
  const auction = useQuery({
    queryKey: detailKey(id),
    queryFn: async () => unwrap(await client.GET('/api/auctions/{id}', { params: { path: { id } } })),
    retry: false,
    // Live auctions change under the viewer: other bids, and the end time passing.
    refetchInterval: (query) => (query.state.data?.status === 'live' ? 5000 : false),
  });
  const show = (detail: Auction) => {
    queryClient.setQueryData(detailKey(id), detail);
    void queryClient.invalidateQueries({ queryKey: LIST_KEY });
  };
  const move = useMutation({ mutationFn: async (m: Move) => unwrap(await MOVES[m].run(id)), onSuccess: show });
  const bid = useMutation({
    mutationFn: async (input: BidInput) => unwrap(await client.POST('/api/auctions/{id}/bids', { params: { path: { id } }, body: input })),
    onSuccess: (detail) => {
      setAmount('');
      show(detail);
    },
  });

  if (auction.isPending) return null;
  if (isNotFound(auction.error)) return <NotFound />;
  if (!auction.data) return <ErrorText error={auction.error} />;
  const a = auction.data;
  const moves = (Object.keys(MOVES) as Move[]).filter((m) => MOVES[m].from === a.status);
  const canBid = a.status === 'live' && can('bids.place');

  return (
    <>
      <PageTitle
        actions={
          can('auctions.manage') &&
          moves.map((m) => (
            <button key={m} type="button" className="btn" disabled={move.isPending} onClick={() => move.mutate(m)}>
              {MOVES[m].label}
            </button>
          ))
        }
      >
        {a.title}
      </PageTitle>
      <ErrorText error={move.error} />
      {a.description && <p className="mb-6 max-w-2xl whitespace-pre-line text-slate-700">{a.description}</p>}
      <dl className="grid max-w-lg grid-cols-[9rem_1fr] gap-y-2 text-sm">
        <dt className="font-medium text-slate-600">Status</dt>
        <dd>
          <span className="badge">{statusLabels[a.status]}</span>
          {a.closedAutomatically && <span className="ms-2 text-slate-600">Closed automatically</span>}
        </dd>
        <dt className="font-medium text-slate-600">Starting price</dt>
        <dd>{a.startingPrice}</dd>
        <dt className="font-medium text-slate-600">Bid increment</dt>
        <dd>{a.bidIncrement}</dd>
        <dt className="font-medium text-slate-600">Ends at</dt>
        <dd>{formatTime(a.endsAt)}</dd>
        <dt className="font-medium text-slate-600">Highest bid</dt>
        <dd>{a.highestBid ?? 'No bids yet'}</dd>
        {a.status === 'closed' && (
          <>
            <dt className="font-medium text-slate-600">Winner</dt>
            <dd>{a.winnerName ?? 'No winner'}</dd>
          </>
        )}
      </dl>

      {canBid && (
        <form
          className="mt-8 flex max-w-lg items-end gap-3"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = BidInput.safeParse({ amount: toNumber(amount) });
            setAmountError(parsed.success ? undefined : fieldErrors(parsed.error).amount);
            if (parsed.success) bid.mutate(parsed.data);
          }}
        >
          <div className="flex-1">
            <TextField label="Amount" type="number" value={amount} onChange={setAmount} error={amountError} />
          </div>
          <button type="submit" className="btn" disabled={bid.isPending}>
            Place bid
          </button>
        </form>
      )}
      {canBid && <p className="mt-2 text-sm text-slate-600">Minimum bid: {a.minimumBid}</p>}
      <div className="mt-2">
        <ErrorText error={bid.error} />
      </div>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Bids</h2>
      {a.bids.length === 0 ? (
        <p className="text-slate-600">No bids yet.</p>
      ) : (
        <table className="table max-w-2xl">
          <thead>
            <tr>
              <th>Amount</th>
              <th>Bidder</th>
              <th>Placed at</th>
            </tr>
          </thead>
          <tbody>
            {a.bids.map((b) => (
              <tr key={b.id}>
                <td>{b.amount}</td>
                <td>{b.bidderName}</td>
                <td>{formatTime(b.placedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-8">
        <Link to="/auctions" className="text-sm text-teal-700 underline">
          Back to auctions
        </Link>
      </p>
    </>
  );
}

const EMPTY = { title: '', description: '', startingPrice: '', bidIncrement: '', endsAt: '' };

export function NewAuction() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: async (input: AuctionInput) => unwrap(await client.POST('/api/auctions', { body: input })),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: LIST_KEY });
      void navigate(`/auctions/${saved.id}`);
    },
  });
  const set = (key: keyof typeof EMPTY) => (value: string) => setForm({ ...form, [key]: value });

  return (
    <>
      <PageTitle>New auction</PageTitle>
      <Form
        onSubmit={() => {
          const parsed = AuctionInput.safeParse({
            ...form,
            startingPrice: toNumber(form.startingPrice),
            bidIncrement: toNumber(form.bidIncrement),
            // The datetime-local value is the user's local time.
            endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : '',
          });
          setErrors(parsed.success ? {} : fieldErrors(parsed.error));
          if (parsed.success) save.mutate(parsed.data);
        }}
      >
        <TextField label="Title" value={form.title} onChange={set('title')} error={errors.title} />
        <TextAreaField label="Description" value={form.description} onChange={set('description')} error={errors.description} />
        <TextField label="Starting price" type="number" value={form.startingPrice} onChange={set('startingPrice')} error={errors.startingPrice} />
        <TextField label="Bid increment" type="number" value={form.bidIncrement} onChange={set('bidIncrement')} error={errors.bidIncrement} />
        <TextField label="Ends at" type="datetime-local" value={form.endsAt} onChange={set('endsAt')} error={errors.endsAt} />
        <ErrorText error={save.error} />
        <div className="flex gap-3">
          <button type="submit" className="btn" disabled={save.isPending}>
            Save
          </button>
          <Link to="/auctions" className="btn-secondary">
            Cancel
          </Link>
        </div>
      </Form>
    </>
  );
}
