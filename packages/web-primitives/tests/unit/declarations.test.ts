// Apps compile against the package's emitted declarations (dist/*.d.ts), not its source (T012).
// This builds the design-system packages and this package into a scratch folder, with no client
// registered (as the release build sees it), then type-checks app-style pages against the built
// declarations: a registered client, list, form and detail pages, a slot fill and createWebApp.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkDeclarations } from '../../../primitives/tests/declarations-helper.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.resolve(here, '../..');
const ds = path.resolve(pkg, '../design-system');

const consumer = `
import { createWebApp, defineDetailPage, defineFormPage, defineListPage, slot, type SlotProps } from './dist/index.js';

type Json<T> = { content: { 'application/json': T } };
type Note = { id: string; title: string; archived: boolean };
interface paths {
  '/api/notes/list-notes': { get: { parameters: { query?: { limit?: number; offset?: number } }; responses: { 200: Json<{ items: Note[] }> } } };
  '/api/notes/get-note': { get: { parameters: { query: { id: string } }; responses: { 200: Json<Note> } } };
  '/api/notes/create-note': { post: { parameters: { query?: never }; requestBody: Json<{ title: string; body?: string }>; responses: { 200: Json<Note> } } };
  '/api/notes/archive-note': { post: { parameters: { query?: never }; requestBody: Json<{ id: string }>; responses: { 200: Json<Note> } } };
  '/api/notes/settings': { get: { parameters: { query?: never }; responses: { 200: Json<{ theme: string }> } } };
  '/api/notes/by-project': { get: { parameters: { query: { projectId: string } }; responses: { 200: Json<{ items: Note[] }> } } };
}
declare module './dist/index.js' {
  interface Register {
    paths: paths;
  }
}

const t = (en: string) => ({ en, ar: en });
export const list = defineListPage({ id: 'notes.list', path: '/notes', title: t('Notes'), operation: '/api/notes/list-notes', rows: 'items', columns: [{ field: 'title', label: t('Title') }], empty: t('None'), rowAction: '/notes/:id', slots: ['footer'] });
export const form = defineFormPage({ id: 'notes.new', path: '/notes/new', title: t('New'), operation: '/api/notes/create-note', fields: { title: { label: t('Title') }, body: { label: t('Body'), control: 'long-text' } }, submit: t('Save'), then: (note) => '/notes/' + note.id, notApplicable: { loading: 'no data', empty: 'no records' } });
export const detail = defineDetailPage({ id: 'notes.detail', path: '/notes/:id', title: t('Note'), operation: '/api/notes/get-note', fields: [{ field: 'archived', label: t('Archived') }], notFound: t('Gone'), actions: [{ label: t('Archive'), operation: '/api/notes/archive-note', input: (note) => ({ id: note.id }) }], slots: ['sidebar'] });
const Panel = ({ record }: SlotProps<typeof detail.slots.sidebar>) => record.title;
const Footer = ({ rows }: SlotProps<typeof list.slots.footer>) => String(rows.length);
// A GET with no input is no record query, and a list needing other input is no list query.
// @ts-expect-error the settings query takes no id
export const wrongDetail = defineDetailPage({ id: 'notes.settings', path: '/s/:id', title: t('S'), operation: '/api/notes/settings', fields: [], notFound: t('Gone') });
// @ts-expect-error the page sends only limit and offset, not projectId
export const wrongList = defineListPage({ id: 'notes.by-project', path: '/p', title: t('P'), operation: '/api/notes/by-project', rows: 'items', columns: [], empty: t('None') });
export const web = createWebApp({ pages: [list, form, detail], slots: [slot(detail.slots.sidebar, Panel), slot(list.slots.footer, Footer)] });
`;

describe('emitted declarations (what apps compile against)', () => {
  it('build with no client registered, and type-check app pages that use every web primitive', () => {
    const r = checkDeclarations({
      pkg,
      consumer: { file: 'consumer.ts', source: consumer },
      deps: [
        { name: '@joistkit/ds-components', dir: path.join(ds, 'components') },
        { name: '@joistkit/ds-patterns', dir: path.join(ds, 'patterns') },
      ],
    });
    try {
      expect(r.build).toBe('');
      expect(r.check).toBe('');
    } finally {
      r.cleanup();
    }
  });
});
