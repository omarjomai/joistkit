// Case k: the generated client called with the wrong input.
import { createApiClient } from '../fixture/web/generated/api.ts';

const api = createApiClient();

export const created = api.POST('/api/notes/create-note', {
  body: {
    // expect-error TS2322: Type 'number' is not assignable to type 'string'
    title: 42,
    slug: 'answer',
  },
});
