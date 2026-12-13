import { Button } from '@joistkit/ds-components';
import type { ReactNode } from 'react';
import { formatValue, type PatternLanguage } from './format.js';
import { PageState, type PageStateProps } from './page-state.js';
import { SimplePage } from './simple-page.js';

export interface ListColumn {
  key: string;
  /** Already in the page language. */
  label: string;
}

export interface PagerControl {
  label: string;
  disabled: boolean;
  onSelect: () => void;
}

export interface ListPageProps {
  title: string;
  lang: PatternLanguage;
  actions?: ReactNode;
  columns: readonly ListColumn[];
  rows: readonly Record<string, unknown>[];
  /** When set, the state panel replaces the table. */
  state?: PageStateProps;
  /** Makes the first cell of each row a button that opens the row. */
  onRowSelect?: (index: number) => void;
  /** Accessible name of a row's button when its first cell is empty. */
  openRowLabel?: (index: number) => string;
  /** Shown with the rows, and with the empty state (a page past the end), not with the others. */
  pager?: { previous: PagerControl; next: PagerControl };
  /** Extension-point fills, after the table; shown only with the rows. */
  aside?: ReactNode;
}

/** A table of records with its four screen states (spec 004b, contracts/page-patterns.md). */
export function ListPage({ title, lang, actions, columns, rows, state, onRowSelect, openRowLabel, pager, aside }: ListPageProps) {
  const showPager = pager !== undefined && (state === undefined || state.state === 'empty');
  return (
    <SimplePage title={title} actions={actions}>
      {state !== undefined ? (
        <PageState {...state} />
      ) : (
        <div className="overflow-x-auto rounded-panel border border-border">
          <table className="w-full border-collapse text-start text-sm">
            <thead className="bg-surface-muted">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} scope="col" className="px-4 py-2 text-start font-semibold text-text">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={String(row.id ?? index)} className="border-t border-border">
                  {columns.map((c, ci) => {
                    const text = formatValue(row[c.key], lang);
                    return (
                      <td key={c.key} className="px-4 py-2 text-start align-top text-text">
                        {ci === 0 && onRowSelect !== undefined ? (
                          <button
                            type="button"
                            onClick={() => onRowSelect(index)}
                            aria-label={text === '' ? (openRowLabel?.(index) ?? String(index + 1)) : undefined}
                            className="text-start font-medium text-primary underline"
                          >
                            {text === '' ? '…' : <bdi>{text}</bdi>}
                          </button>
                        ) : (
                          <bdi>{text}</bdi>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {showPager && pager !== undefined ? (
        <nav className="flex items-center justify-between gap-4">
          <Button disabled={pager.previous.disabled} onClick={pager.previous.onSelect}>
            {pager.previous.label}
          </Button>
          <Button disabled={pager.next.disabled} onClick={pager.next.onSelect}>
            {pager.next.label}
          </Button>
        </nav>
      ) : null}
      {state !== undefined || aside === undefined ? null : <aside className="flex flex-col gap-4">{aside}</aside>}
    </SimplePage>
  );
}
