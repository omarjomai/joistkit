import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DetailPage, formatValue } from '../src/index.ts';

afterEach(cleanup);

const fields = [
  { label: 'Title', value: 'First' },
  { label: 'Views', value: 1234 },
  { label: 'Body', value: null },
  { label: 'Archived', value: false },
];

describe('DetailPage', () => {
  it('shows the fields, numbers per language, null as empty', () => {
    for (const lang of ['en', 'ar'] as const) {
      render(<DetailPage title="Note" lang={lang} fields={fields} />);
      expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual(['First', formatValue(1234, lang), '', formatValue(false, lang)]);
      cleanup();
    }
  });

  it('runs an action, and shows an action error', () => {
    const onSelect = vi.fn();
    render(<DetailPage title="Note" lang="en" fields={fields} actions={[{ key: 'archive', label: 'Archive', tone: 'danger', onSelect }]} actionError="Refused" />);
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(onSelect).toHaveBeenCalledOnce();
    expect(screen.getByRole('alert').textContent).toBe('Refused');
  });

  it('asks for confirmation in place of the actions', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <DetailPage
        title="Note"
        lang="en"
        fields={fields}
        actions={[{ key: 'archive', label: 'Archive', onSelect: vi.fn() }]}
        confirmation={{ message: 'Archive this note?', confirmLabel: 'Confirm', cancelLabel: 'Cancel', onConfirm, onCancel, actionKey: 'archive' }}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Archive' })).toBeNull();
    expect(screen.getByRole('alertdialog', { name: 'Archive this note?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect([onCancel.mock.calls.length, onConfirm.mock.calls.length]).toEqual([1, 1]);
  });

  it('moves focus into the question (Cancel), cancels on Escape, and returns focus to the action', () => {
    const onCancel = vi.fn();
    const actions = [{ key: 'archive', label: 'Archive', onSelect: vi.fn() }];
    const confirmation = { message: 'Archive?', confirmLabel: 'Confirm', cancelLabel: 'Cancel', onConfirm: vi.fn(), onCancel, actionKey: 'archive' };
    const { rerender } = render(<DetailPage title="Note" lang="en" fields={fields} actions={actions} confirmation={confirmation} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledOnce();
    rerender(<DetailPage title="Note" lang="en" fields={fields} actions={actions} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Archive' }));
  });

  it('keeps focus where the user put it when an open question re-renders', () => {
    const actions = [{ key: 'archive', label: 'Archive', onSelect: vi.fn() }];
    const question = () => ({ message: 'Archive?', confirmLabel: 'Confirm', cancelLabel: 'Cancel', onConfirm: vi.fn(), onCancel: vi.fn(), actionKey: 'archive' });
    const { rerender } = render(<DetailPage title="Note" lang="en" fields={fields} actions={actions} confirmation={question()} />);
    screen.getByRole('button', { name: 'Confirm' }).focus();
    rerender(<DetailPage title="Note" lang="en" fields={fields} actions={actions} confirmation={question()} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Confirm' }));
  });

  it('returns focus to the action once its button is enabled again', () => {
    const question = { message: 'Archive?', confirmLabel: 'Confirm', cancelLabel: 'Cancel', onConfirm: vi.fn(), onCancel: vi.fn(), actionKey: 'archive' };
    const action = (disabled: boolean) => [{ key: 'archive', label: 'Archive', disabled, onSelect: vi.fn() }];
    const { rerender } = render(<DetailPage title="Note" lang="en" fields={fields} actions={action(false)} confirmation={question} />);
    rerender(<DetailPage title="Note" lang="en" fields={fields} actions={action(true)} />);
    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Archive' }));
    rerender(<DetailPage title="Note" lang="en" fields={fields} actions={action(false)} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Archive' }));
  });

  it('shows the state panel instead of the record, and the slot area beside it', () => {
    render(<DetailPage title="Note" lang="en" fields={fields} state={{ state: 'empty', message: 'Not found' }} />);
    expect(screen.queryByRole('definition')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Not found');
    cleanup();
    render(<DetailPage title="Note" lang="en" fields={fields} aside={<p>slot</p>} />);
    expect(screen.getByRole('complementary').textContent).toBe('slot');
  });
});
