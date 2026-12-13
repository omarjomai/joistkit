// Case l, correct: only declared output fields are read.
import { createApiClient } from '../fixture/web/generated/api.ts';

const api = createApiClient();

export async function titles(): Promise<string[]> {
  const { data } = await api.GET('/api/notes/list-notes', { params: { query: {} } });
  return (data?.items ?? []).map((note) => note.title);
}
