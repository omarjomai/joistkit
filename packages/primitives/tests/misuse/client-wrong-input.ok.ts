// Case k, correct.
import { createApiClient } from '../fixture/web/generated/api.ts';

const api = createApiClient();

export const created = api.POST('/api/notes/create-note', { body: { title: 'Forty-two', slug: 'answer' } });
