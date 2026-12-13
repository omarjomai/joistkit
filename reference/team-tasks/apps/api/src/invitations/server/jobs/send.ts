// The job that sends an invitation (spec 006 research R8, contracts/email.md). Its payload is the
// invitation's id only. The secret is made here, at send time: its hash is stored, the secret goes
// into the email's link and nowhere else. A failed send throws, which rolls the hash back; the job
// is retried (5 attempts), and only the newest link works.
import { defineJob } from '@joistkit/primitives';
import { and, eq } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { usersByIds } from '../../../auth/server/public.js';
import { sendEmail } from '../../../notifications-email/server/public.js';
import { organizationsByIds } from '../../../organizations/server/public.js';
import { invitations } from '../schema.js';

export const send = defineJob({
  name: 'send',
  payload: z.object({ invitationId: z.uuid() }),
  maxAttempts: 5,
  handler: async ({ db, actor, tenant, payload }) => {
    const invitation = await tenant(invitations).get(payload.invitationId);
    if (invitation === undefined || invitation.status !== 'pending') return;
    const secret = randomBytes(32).toString('base64url');
    const t = invitations.table;
    // Only while it is still pending (a revoke may have come in the meantime).
    const updated = await db
      .update(t)
      .set({ tokenHash: createHash('sha256').update(secret).digest('hex') })
      .where(and(eq(t.id, invitation.id), eq(t.organizationId, actor.organizationId as string), eq(t.status, 'pending')))
      .returning({ id: t.id });
    if (updated.length === 0) return;
    const inviter = (await usersByIds(db, [invitation.invitedBy])).get(invitation.invitedBy);
    const organization = (await organizationsByIds(db, [invitation.organizationId])).get(invitation.organizationId);
    if (inviter === undefined || organization === undefined) throw new Error(`invitation ${invitation.id}: its inviter or organization is gone`);
    await sendEmail({
      to: invitation.email,
      template: 'invitation',
      language: inviter.language,
      values: { inviterName: inviter.name, organizationName: organization.name, role: invitation.role, expiresAt: invitation.expiresAt, linkPath: `/invitations/accept/${secret}` },
    });
  },
});
