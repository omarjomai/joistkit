import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListPage, formatValue } from '../src/index.ts';

afterEach(() => {
  cleanup();
  document.documentElement.dir = '';
});

const columns = [
  { key: 'title', label: 'Title' },
  { key: 'views', label: 'Views' },
  { key: 'updatedAt', label: 'Updated' },
  { key: 'note', label: 'Note' },
];
const rows = [{ id: 'a', title: 'First', views: 1234, updatedAt: '2026-12-08T10:30:00Z', note: null }];

describe('ListPage', () => {
  it('renders the columns in order and the rows, numbers and dates per language, null as empty', () => {
    for (const lang of ['en', 'ar'] as const) {
      render(<ListPage title="Notes" lang={lang} columns={columns} rows={rows} />);
      const table = screen.getByRole('table');
      expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Title', 'Views', 'Updated', 'Note']);
      const cells = within(table).getAllByRole('cell').map((c) => c.textContent);
      expect(cells).toEqual(['First', formatValue(1234, lang), formatValue('2026-12-08T10:30:00Z', lang), '']);
      expect(cells.join(' ')).not.toContain('null');
      cleanup();
    }
  });

  it('opens a row through a button in its first cell', () => {
    const onRowSelect = vi.fn();
    render(<ListPage title="Notes" lang="en" columns={columns} rows={rows} onRowSelect={onRowSelect} />);
    fireEvent.click(screen.getByRole('button', { name: 'First' }));
    expect(onRowSelect).toHaveBeenCalledWith(0);
  });

  it('shows the state panel instead of the table; keeps the pager only with the empty state', () => {
    const pager = { previous: { label: 'Previous', disabled: false, onSelect: vi.fn() }, next: { label: 'Next', disabled: true, onSelect: vi.fn() } };
    render(<ListPage title="Notes" lang="en" columns={columns} rows={[]} state={{ state: 'empty', message: 'No more rows' }} pager={pager} aside={<p>panel</p>} />);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('No more rows');
    expect((screen.getByRole('button', { name: 'Previous' }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByRole('complementary')).toBeNull();
    cleanup();
    for (const state of ['loading', 'error', 'no-permission'] as const) {
      render(<ListPage title="Notes" lang="en" columns={columns} rows={[]} state={{ state, message: state }} pager={pager} />);
      expect(screen.queryByRole('button', { name: 'Previous' })).toBeNull();
      cleanup();
    }
  });

  it('isolates each value for bidirectional text, and names a row button whose first cell is empty', () => {
    render(<ListPage title="Notes" lang="ar" columns={columns} rows={[{ id: 'x', title: '', views: 3 }]} onRowSelect={vi.fn()} openRowLabel={(i) => `فتح الصف ${i + 1}`} />);
    expect(screen.getByRole('button', { name: 'فتح الصف 1' })).toBeTruthy();
    expect(screen.getAllByRole('cell')[1]?.querySelector('bdi')?.textContent).toBe(formatValue(3, 'ar'));
  });

  it('pages with previous and next', () => {
    const next = vi.fn();
    render(
      <ListPage
        title="Notes"
        lang="en"
        columns={columns}
        rows={rows}
        pager={{ previous: { label: 'Previous', disabled: true, onSelect: vi.fn() }, next: { label: 'Next', disabled: false, onSelect: next } }}
      />,
    );
    expect((screen.getByRole('button', { name: 'Previous' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(next).toHaveBeenCalledOnce();
  });

  it('renders right to left with Arabic labels, and its slot area', () => {
    document.documentElement.dir = 'rtl';
    render(<ListPage title="الملاحظات" lang="ar" columns={[{ key: 'title', label: 'العنوان' }]} rows={rows} aside={<p>panel</p>} />);
    expect(screen.getByRole('columnheader').textContent).toBe('العنوان');
    expect(screen.getByRole('columnheader').className).toContain('text-start');
    expect(screen.getByRole('complementary').textContent).toBe('panel');
  });
});
