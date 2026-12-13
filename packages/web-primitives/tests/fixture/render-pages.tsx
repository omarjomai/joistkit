// Test setup shared by spec 006's page tests (page-texts, unauthenticated): the bilingual texts of
// the notes pages they define, and a render of a web app's routes at a path, with the PagesProvider
// over 004's generated "notes" client. The fixture pages stay in notes/web; these tests define their
// own pages to exercise 006's page options.
import { PagesProvider, type Language, type Text, type WebApp } from '@joistkit/web-primitives';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, vi } from 'vitest';
import { createApiClient } from '../../../primitives/tests/fixture/web/generated/api.ts';

export const text = {
  notes: { en: 'Notes', ar: 'الملاحظات' },
  noNotes: { en: 'No notes.', ar: 'لا ملاحظات.' },
  note: { en: 'Note', ar: 'ملاحظة' },
  notFound: { en: 'Not found.', ar: 'غير موجود.' },
  newNote: { en: 'New note', ar: 'ملاحظة جديدة' },
  title: { en: 'Title', ar: 'العنوان' },
  slug: { en: 'Slug', ar: 'المعرّف' },
  archive: { en: 'Archive', ar: 'أرشفة' },
  create: { en: 'Create', ar: 'إنشاء' },
} satisfies Record<string, Text>;

export interface RenderOptions {
  language?: Language;
  onUnauthenticated?: (path: string) => void;
}

/**
 * Returns a render of the web app's routes at a path (in a memory router, with a query client that
 * does not retry); it returns the router. Registers, for the calling test file, a cleanup of the
 * rendered tree and of the fetch stub after each test.
 */
export function pageRenderer(web: WebApp) {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  return (path: string, options: RenderOptions = {}) => {
    const router = createMemoryRouter(web.routes, { initialEntries: [path] });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <PagesProvider client={createApiClient('http://localhost')} language={options.language ?? 'en'} onUnauthenticated={options.onUnauthenticated}>
          <RouterProvider router={router} />
        </PagesProvider>
      </QueryClientProvider>,
    );
    return router;
  };
}
