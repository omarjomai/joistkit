// The fixture's web code: it reaches the API only through the generated client (spec US3, SC-002).
import { createApiClient } from './generated/api.ts';

const api = createApiClient();

export async function listNoteTitles(limit = 20): Promise<string[]> {
  const { data, error } = await api.GET('/api/notes/list-notes', { params: { query: { limit } } });
  if (error) throw new Error(error.error.message);
  return data.items.map((note) => note.title);
}

export async function createNote(title: string, slug: string): Promise<string> {
  const { data, error } = await api.POST('/api/notes/create-note', { body: { title, slug } });
  if (error) throw new Error(error.error.message);
  return data.id;
}

export async function archiveNote(id: string): Promise<boolean> {
  const { data, error } = await api.POST('/api/notes/archive-note', { body: { id } });
  if (error) throw new Error(error.error.message);
  return data.archived;
}

export async function noteTitle(id: string): Promise<string> {
  const { data, error } = await api.GET('/api/notes/get-note', { params: { query: { id } } });
  if (error) throw new Error(error.error.message);
  return data.title;
}
