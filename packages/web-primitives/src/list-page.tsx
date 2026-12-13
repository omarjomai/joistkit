// defineListPage (spec 004b US1, FR-004): a list operation shown as a table, with paging, a row
// action, page actions, extension points and the four screen states in both languages.
import { Button } from '@joistkit/ds-components';
import { ListPage } from '@joistkit/ds-patterns';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { ListPath, ListRowsField, RowOf } from './operations.js';
import { builtIn, call, checkPageId, pick, shownValue, slotPoints, stateOf, statePanel, usePages, useSlotArea, type NotApplicable, type PageDefinition, type PageId, type SlotPoint, type Text, type ValueTexts } from './view.js';

export interface ListPageOptions<Id extends PageId, Path extends string, P extends ListPath, R extends ListRowsField<P>, S extends string> {
  id: Id;
  path: Path;
  title: Text;
  /** A list operation of the generated client. */
  operation: P;
  /** The output field that holds the rows. */
  rows: R;
  /** `values`: the page's texts for fixed values of the column (spec 006), shown instead of the raw value. */
  columns: NoInfer<readonly { field: keyof RowOf<P, R> & string; label: Text; values?: ValueTexts }[]>;
  /** Shown when there are no rows. */
  empty: Text;
  /** Sent as `limit`; default 20. Above the operation's maximum, the server refuses it. */
  pageSize?: number;
  /** The detail page to open for a row, with `:id` replaced by the row's id (rows must have an `id`). */
  rowAction?: NoInfer<'id' extends keyof RowOf<P, R> ? `${string}:id${string}` : never>;
  actions?: readonly { label: Text; to: string }[];
  /** Extension points; a fill receives `{ rows }`. */
  slots?: readonly S[];
  notApplicable?: NotApplicable;
}

export interface ListPageDefinition<Id extends string, Path extends string, Row, S extends string> extends PageDefinition {
  readonly kind: 'list';
  readonly id: Id;
  readonly path: Path;
  readonly slots: { readonly [K in S]: SlotPoint<{ rows: readonly Row[] }> };
}

const NO_ROWS: readonly Record<string, unknown>[] = [];

export function defineListPage<const Id extends PageId, const Path extends string, P extends ListPath, R extends ListRowsField<P>, const S extends string = never>(
  options: ListPageOptions<Id, Path, P, R, S>,
): ListPageDefinition<Id, Path, RowOf<P, R>, S> {
  checkPageId(options.id);
  const pageSize = options.pageSize ?? 20;
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new Error(`page ${options.id}: pageSize must be a positive integer`);
  const slots = slotPoints<S, { rows: readonly RowOf<P, R>[] }>(options.id, options.slots ?? []);

  function ListPageView() {
    const { client, language, onUnauthenticated } = usePages();
    const navigate = useNavigate();
    const location = useLocation();
    const [offset, setOffset] = useState(0);
    const query = useQuery({
      queryKey: [options.operation, { limit: pageSize, offset }],
      queryFn: () => call(client, 'GET', options.operation, { params: { query: { limit: pageSize, offset } } }),
      retry: false,
      // Fail, rather than wait, when the browser reports no network: the error state offers a retry.
      networkMode: 'always',
      // While the next page loads, keep the current rows (and the pager, and keyboard focus on it).
      placeholderData: keepPreviousData,
    });
    const outcome = query.isPending ? undefined : query.data;
    const rows = useMemo(
      () => (outcome?.ok ? ((outcome.data as Record<string, unknown> | undefined)?.[options.rows] as Record<string, unknown>[] | undefined) : undefined) ?? NO_ROWS,
      [outcome],
    );
    const state = stateOf(outcome, 'list', () => rows.length === 0);
    // Spec 006: a signed-out load goes to the app's sign-in, which returns here; nothing shows meanwhile.
    const signedOut = outcome?.ok === false && outcome.status === 401 && onUnauthenticated !== undefined;
    useEffect(() => {
      if (signedOut) onUnauthenticated?.(location.pathname + location.search);
    }, [signedOut, onUnauthenticated, location.pathname, location.search]);
    const shownRows = useMemo(
      () =>
        options.columns.some((c) => c.values !== undefined)
          ? rows.map((row) => ({ ...row, ...Object.fromEntries(options.columns.filter((c) => c.values !== undefined).map((c) => [c.field, shownValue(row[c.field], c.values, language)])) }))
          : rows,
      [rows, language],
    );
    const slotProps = useMemo(() => ({ rows }), [rows]);
    const aside = useSlotArea(slots as Record<string, SlotPoint<unknown>>, slotProps);
    // A page past the end (the total was an exact multiple of the page size) keeps the pager, so
    // the user can go back, and says there are no more rows rather than "no rows yet".
    const pastTheEnd = state === 'empty' && offset > 0;
    const message = { loading: builtIn.loading, empty: pastTheEnd ? builtIn.noMore : options.empty, error: builtIn.error, 'no-permission': builtIn.noPermission };
    const paged = offset > 0 || rows.length >= pageSize;
    if (signedOut) return null;
    return (
      <ListPage
        title={pick(options.title, language)}
        lang={language}
        actions={
          options.actions && options.actions.length > 0
            ? options.actions.map((a) => (
                <Button key={a.to} tone="primary" onClick={() => void navigate(a.to)}>
                  {pick(a.label, language)}
                </Button>
              ))
            : undefined
        }
        columns={options.columns.map((c) => ({ key: c.field, label: pick(c.label, language) }))}
        rows={shownRows}
        state={statePanel(state, message, language, () => void query.refetch())}
        onRowSelect={
          options.rowAction === undefined
            ? undefined
            : (index) => void navigate((options.rowAction as string).replace(':id', encodeURIComponent(String(rows[index]?.id ?? ''))))
        }
        openRowLabel={(index) => `${pick(builtIn.openRow, language)} ${index + 1}`}
        pager={
          paged
            ? {
                // Not disabled while a new page loads (a disabled button loses keyboard focus): while
                // the previous page is shown as a placeholder, presses are ignored instead. A
                // background refresh of a page already shown does not block paging.
                previous: { label: pick(builtIn.previous, language), disabled: offset === 0, onSelect: () => (query.isPlaceholderData ? undefined : setOffset(Math.max(0, offset - pageSize))) },
                next: { label: pick(builtIn.next, language), disabled: rows.length < pageSize, onSelect: () => (query.isPlaceholderData ? undefined : setOffset(offset + pageSize)) },
              }
            : undefined
        }
        aside={aside}
      />
    );
  }

  return Object.freeze({
    type: 'page',
    kind: 'list',
    id: options.id,
    path: options.path,
    operations: [options.operation],
    notApplicable: options.notApplicable ?? {},
    slots,
    Component: ListPageView,
  });
}
