// Case l: web code reads an output field that the operation does not declare (the sensitive
// `secret` column is stored but never part of the output).
import { createApiClient } from '../fixture/web/generated/api.ts';

const api = createApiClient();

export async function secrets(): Promise<unknown[]> {
  const { data } = await api.GET('/api/notes/list-notes', { params: { query: {} } });
  // expect-error TS2339: Property 'secret' does not exist
  return (data?.items ?? []).map((note) => note.secret);
}
