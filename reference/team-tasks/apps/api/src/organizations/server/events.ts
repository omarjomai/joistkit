import { defineEvent, on } from '@joistkit/primitives';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { signedUp } from '../../auth/server/public.js';
import { organizations } from './schema.js';
import { slugFrom, withSuffix } from './slug.js';

/** An organization exists, with its first owner (spec 006 research R6); `members-roles` adds the membership. */
export const created = defineEvent({
  name: 'created',
  payload: z.object({ organizationId: z.uuid(), ownerUserId: z.uuid() }),
});

/** Sign-up with an organization name: create it with the id sign-up chose, then announce it. */
export const onSignedUp = on(signedUp, async ({ db, payload, emit }) => {
  const base = slugFrom(payload.organizationName);
  let slug = base;
  for (let tries = 0; ; tries++) {
    const taken = await db.select({ id: organizations.table.id }).from(organizations.table).where(eq(organizations.table.slug, slug)).limit(1);
    if (taken.length === 0) break;
    // A slug taken again and again is a bug or an attack; the unique constraint is the last word.
    if (tries >= 5) break;
    slug = withSuffix(base);
  }
  await db.insert(organizations.table).values({ id: payload.organizationId, name: payload.organizationName, slug });
  await emit(created, { organizationId: payload.organizationId, ownerUserId: payload.userId });
});
