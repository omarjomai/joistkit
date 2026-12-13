// Spec 004b US5 (quickstart V5): extension points and fills on the fixture note detail page.
import { slot } from '@joistkit/web-primitives';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { noteDetail } from '../fixture/notes/web/pages/note-detail.tsx';
import { fills } from '../fixture/notes/web/slots.tsx';
import { note, renderApp, stubApi } from '../fixture/render.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ID = note(1).id;
const reply = { 'GET /api/notes/get-note': [200, note(1)] as [number, unknown] };

describe('slots', () => {
  it('names the point <page id>.<place>', () => {
    expect(noteDetail.slots.sidebar.name).toBe('notes.detail.sidebar');
  });

  it('renders a fill at its point with the declared props', async () => {
    stubApi(reply);
    renderApp(`/notes/${ID}`);
    const aside = await screen.findByRole('complementary');
    expect(aside.textContent).toBe('/note-1');
    expect(aside.querySelector('[data-slot="notes.detail.sidebar"]')).not.toBeNull();
  });

  it('renders nothing at a point with no fill, and the page is unchanged', async () => {
    stubApi(reply);
    renderApp(`/notes/${ID}`, { slots: [] });
    await screen.findAllByRole('definition');
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('keeps the listed order of fills', async () => {
    stubApi(reply);
    const second = slot(noteDetail.slots.sidebar, ({ record }) => <p>second {record.title}</p>);
    renderApp(`/notes/${ID}`, { slots: [...fills, second] });
    const aside = await screen.findByRole('complementary');
    expect([...aside.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['/note-1', 'second Note 1']);
  });

  it('contains a fill that throws: the page and the other fills still render', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    stubApi(reply);
    const broken = slot(noteDetail.slots.sidebar, () => {
      throw new Error('broken panel');
    });
    renderApp(`/notes/${ID}`, { slots: [broken, ...fills] });
    const aside = await screen.findByRole('complementary');
    expect(aside.textContent).toBe('/note-1');
    expect(screen.getAllByRole('definition')[0]?.textContent).toBe('Note 1');
  });

  it('refuses something that is not a point', () => {
    expect(() => slot({ type: 'other' } as never, () => null)).toThrow(/must be an extension point/);
  });
});
