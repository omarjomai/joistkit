// Spec 004b US4 (quickstart V4): the fixture note detail page and its archive action.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { note, renderApp, stubApi } from '../fixture/render.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const GET = 'GET /api/notes/get-note';
const ARCHIVE = 'POST /api/notes/archive-note';
const ID = note(1).id;
const texts = {
  en: { title: 'Note', labels: ['Title', 'Slug', 'Text', 'Archived'], notFound: 'This note does not exist.', archive: 'Archive', confirm: 'Confirm', cancel: 'Cancel', question: 'Archive this note?', denied: 'You do not have permission', deniedAction: 'You do not have permission to do this.', error: 'Something went wrong', loading: 'Loading…', no: 'No', yes: 'Yes' },
  ar: { title: 'ملاحظة', labels: ['العنوان', 'المعرّف', 'النص', 'مؤرشفة'], notFound: 'هذه الملاحظة غير موجودة.', archive: 'أرشفة', confirm: 'تأكيد', cancel: 'إلغاء', question: 'هل تريد أرشفة هذه الملاحظة؟', denied: 'ليست لديك صلاحية', deniedAction: 'ليست لديك صلاحية للقيام بهذا الإجراء.', error: 'حدث خطأ', loading: 'جارٍ التحميل…', no: 'لا', yes: 'نعم' },
};

describe.each(['en', 'ar'] as const)('detail page in %s', (lang) => {
  const t = texts[lang];

  it('shows the record fields with their labels, values per language', async () => {
    const sent = stubApi({ [GET]: [200, note(1, { body: null })] });
    renderApp(`/notes/${ID}`, { language: lang });
    await screen.findAllByRole('definition');
    expect(screen.getAllByRole('term').map((d) => d.textContent)).toEqual(t.labels);
    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual(['Note 1', 'note-1', '', t.no]);
    expect(sent[0]?.query).toEqual({ id: ID });
  });

  it('shows the not-found message as the empty state on 404', async () => {
    stubApi({ [GET]: [404, { error: { code: 'not_found', message: 'note not found' } }] });
    renderApp(`/notes/${ID}`, { language: lang });
    const status = await screen.findByRole('status');
    await waitFor(() => expect(status.getAttribute('data-state')).toBe('empty'));
    expect(status.textContent).toBe(t.notFound);
  });

  it('shows loading, error and no-permission states', async () => {
    stubApi({});
    renderApp(`/notes/${ID}`, { language: lang });
    expect(screen.getByRole('status').textContent).toBe(t.loading);
    cleanup();
    stubApi({ [GET]: [503, { error: { code: 'unavailable', message: 'The database is unavailable', retryable: true } }] });
    renderApp(`/notes/${ID}`, { language: lang });
    await waitFor(() => expect(screen.getByRole('status').getAttribute('data-state')).toBe('error'));
    expect(screen.getByRole('status').textContent).toContain(t.error);
    cleanup();
    stubApi({ [GET]: [403, { error: { code: 'forbidden', message: 'needs notes.read' } }] });
    renderApp(`/notes/${ID}`, { language: lang });
    await waitFor(() => expect(screen.getByRole('status').getAttribute('data-state')).toBe('no-permission'));
    expect(screen.getByRole('status').textContent).toContain(t.denied);
  });

  it('asks before archiving; cancelling sends nothing; confirming sends once and reloads the record', async () => {
    let archived = false;
    const sent = stubApi({
      [GET]: () => [200, note(1, { archived })],
      [ARCHIVE]: () => {
        archived = true;
        return [200, note(1, { archived: true })];
      },
    });
    renderApp(`/notes/${ID}`, { language: lang });
    fireEvent.click(await screen.findByRole('button', { name: t.archive }));
    const dialog = screen.getByRole('alertdialog', { name: t.question });
    fireEvent.click(within(dialog).getByRole('button', { name: t.cancel }));
    expect(sent.filter((s) => s.method === 'POST')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: t.archive }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t.confirm }));
    await waitFor(() => expect(screen.getAllByRole('definition')[3]?.textContent).toBe(t.yes));
    expect(sent.filter((s) => s.method === 'POST')).toEqual([{ method: 'POST', path: '/api/notes/archive-note', query: {}, body: { id: ID } }]);
    expect(sent.filter((s) => s.method === 'GET')).toHaveLength(2);
  });

  it('shows a refused action on the page and keeps the record', async () => {
    stubApi({ [GET]: [200, note(1)], [ARCHIVE]: [403, { error: { code: 'forbidden', message: 'needs notes.archive' } }] });
    renderApp(`/notes/${ID}`, { language: lang });
    fireEvent.click(await screen.findByRole('button', { name: t.archive }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t.confirm }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.deniedAction);
    expect(screen.getAllByRole('definition')[0]?.textContent).toBe('Note 1');
  });
});

describe('detail page, other cases', () => {
  it('returns focus to the action after a confirmed action finishes', async () => {
    stubApi({ [GET]: [200, note(1)], [ARCHIVE]: [200, note(1, { archived: true })] });
    renderApp(`/notes/${ID}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Archive' })));
  });

  it('offers a retry in the error state, which loads the record again', async () => {
    let calls = 0;
    stubApi({ [GET]: () => (++calls === 1 ? [500, { error: { code: 'internal', message: 'Internal error' } }] : [200, note(1)]) });
    renderApp(`/notes/${ID}`);
    const status = await screen.findByRole('status');
    await waitFor(() => expect(status.getAttribute('data-state')).toBe('error'));
    fireEvent.click(within(status).getByRole('button', { name: 'Try again' }));
    expect((await screen.findAllByRole('definition'))[0]?.textContent).toBe('Note 1');
  });

  it('starts fresh on another record: no open question or old error carried over', async () => {
    stubApi({ [GET]: (s) => [200, note(s.query.id === ID ? 1 : 2)], [ARCHIVE]: [403, { error: { code: 'forbidden', message: 'no' } }] });
    const { router } = renderApp(`/notes/${ID}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm' }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    await router.navigate(`/notes/${note(2).id}`);
    await waitFor(() => expect(screen.getAllByRole('definition')[0]?.textContent).toBe('Note 2'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('switches language without a new request, including a refused action message', async () => {
    const sent = stubApi({ [GET]: [200, note(1)], [ARCHIVE]: [403, { error: { code: 'forbidden', message: 'no' } }] });
    const app = renderApp(`/notes/${ID}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm' }));
    expect((await screen.findByRole('alert')).textContent).toBe(texts.en.deniedAction);
    const gets = sent.filter((s) => s.method === 'GET').length;
    app.setLanguage('ar');
    expect(screen.getByRole('alert').textContent).toBe(texts.ar.deniedAction);
    expect(screen.getAllByRole('term')[0]?.textContent).toBe('العنوان');
    expect(sent.filter((s) => s.method === 'GET')).toHaveLength(gets);
  });

  it('shows a generic error, not a crash, for an action error body that is not the standard one', async () => {
    stubApi({ [GET]: [200, note(1)], [ARCHIVE]: [500, 'oops'] });
    renderApp(`/notes/${ID}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Something went wrong');
  });

  it('shows a conflict message from the server for a refused action', async () => {
    stubApi({ [GET]: [200, note(1)], [ARCHIVE]: [409, { error: { code: 'conflict', message: 'The record was changed concurrently; retry', retryable: true } }] });
    renderApp(`/notes/${ID}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm' }));
    expect((await screen.findByRole('alert')).textContent).toBe('The record was changed concurrently; retry');
  });
});
