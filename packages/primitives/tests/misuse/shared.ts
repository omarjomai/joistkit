// Definitions shared by the catalog's paired files, so each *.fail.ts and its *.ok.ts differ only
// in the misuse itself.
import { z } from 'zod';
import { defineEvent } from '../../src/event.js';
import { defineJob } from '../../src/job.js';
import { defineModule } from '../../src/module.js';
import { can } from '../../src/policy.js';

/** Case b: an operation whose output has a numeric `size`. */
export const getThing = {
  name: 'get-thing',
  kind: 'query',
  input: z.object({ id: z.string() }),
  output: z.object({ id: z.string(), size: z.number() }),
  policy: can('things.read'),
} as const;

/** Case c: an operation whose input has `id` and `name`, and no `title`. */
export const renameThing = {
  name: 'rename-thing',
  kind: 'command',
  input: z.object({ id: z.string(), name: z.string() }),
  output: z.object({ name: z.string() }),
  policy: can('things.write'),
} as const;

/** Case e: an event with a numeric `parcels`, emitted by a `ship` command. */
export const shipped = defineEvent({ name: 'shipped', payload: z.object({ orderId: z.string(), parcels: z.number() }) });
export const ship = { name: 'ship', kind: 'command', input: z.object({ orderId: z.string() }), output: z.void(), policy: can('orders.ship') } as const;

/** Case g: a job whose payload has `email` and `days`, enqueued by an `invite` command. */
export const sendInvite = defineJob({ name: 'send-invite', payload: z.object({ email: z.email(), days: z.number() }), handler: () => {} });
export const invite = { name: 'invite', kind: 'command', input: z.object({ email: z.string() }), output: z.void(), policy: can('people.invite') } as const;

/** Case h: a module whose configuration needs a 3-letter currency and an integer maximum. */
export const shop = defineModule({ id: 'shop', config: z.object({ currency: z.string().length(3), maxItems: z.number().int() }) });
