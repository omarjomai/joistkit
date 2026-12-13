import { defineOperation, NotFound } from '@joistkit/primitives';
import { z } from 'zod';
import { manage } from '../policies.js';
import { invitations } from '../schema.js';
import { InvitationView, viewOf } from '../view.js';

/** One invitation of the caller's organization; any other is not found. */
export const get = defineOperation({
  name: 'get',
  kind: 'query',
  input: z.object({ id: z.uuid() }),
  output: InvitationView,
  policy: manage,
  handler: async ({ db, tenant, input }) => {
    const row = await tenant(invitations).get(input.id);
    if (row === undefined) throw new NotFound('Invitation not found');
    const [view] = await viewOf(db, [row]);
    return view as z.input<typeof InvitationView>;
  },
});
