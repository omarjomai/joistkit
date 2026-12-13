import { roleLabels, type AcceptInvitationInput, type Invitation, type InvitationLookup, type InviteInput, type MembersOverview } from '@app/contracts';
import { GoneException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, gt } from 'drizzle-orm';
import type { AuthContext } from '../common/auth.js';
import { MailService } from '../common/mail.js';
import { hashPassword, hashToken, newToken } from '../common/secrets.js';
import { CONFIG, type Config } from '../config.js';
import { assertEmailFree, openSession, toMe, type SignedIn } from '../auth/auth.service.js';
import { InjectDb, type Database } from '../db/database.js';
import { invitations, organizations, users } from '../db/schema.js';
import { invitationExpiry, invitationState } from './invitation-state.js';

type InvitationRow = typeof invitations.$inferSelect;

const toInvitation = (row: InvitationRow): Invitation => ({
  id: row.id,
  email: row.email,
  role: row.role,
  createdAt: row.createdAt.toISOString(),
  expiresAt: row.expiresAt.toISOString(),
});

@Injectable()
export class MembersService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async overview(auth: AuthContext): Promise<MembersOverview> {
    const members = await this.db
      .select({ id: users.id, name: users.name, email: users.email, role: users.role })
      .from(users)
      .where(eq(users.organizationId, auth.organizationId))
      .orderBy(asc(users.name));
    const pending = await this.db
      .select()
      .from(invitations)
      .where(and(eq(invitations.organizationId, auth.organizationId), eq(invitations.status, 'pending'), gt(invitations.expiresAt, new Date())))
      .orderBy(desc(invitations.createdAt));
    return { members, invitations: pending.map(toInvitation) };
  }

  async invite(auth: AuthContext, input: InviteInput): Promise<Invitation> {
    await assertEmailFree(this.db, input.email);
    const { token, hash } = newToken();
    const row = await this.db.transaction(async (tx) => {
      // A new invitation replaces any earlier pending one for the same address.
      await tx
        .update(invitations)
        .set({ status: 'revoked' })
        .where(and(eq(invitations.organizationId, auth.organizationId), eq(invitations.email, input.email), eq(invitations.status, 'pending')));
      const [created] = await tx
        .insert(invitations)
        .values({ organizationId: auth.organizationId, email: input.email, role: input.role, tokenHash: hash, invitedById: auth.userId, expiresAt: invitationExpiry(new Date()) })
        .returning();
      return created!;
    });
    const link = `${this.config.appBaseUrl}/invitations/${token}`;
    await this.mail.send(
      input.email,
      `You are invited to join ${auth.organizationName}`,
      [
        `${auth.name} invited you to join ${auth.organizationName} as ${roleLabels[input.role]}.`,
        '',
        `Accept the invitation: ${link}`,
        '',
        'The link works once and expires in 7 days.',
      ].join('\n'),
    );
    return toInvitation(row);
  }

  async revoke(auth: AuthContext, id: string): Promise<void> {
    const revoked = await this.db
      .update(invitations)
      .set({ status: 'revoked' })
      .where(and(eq(invitations.id, id), eq(invitations.organizationId, auth.organizationId), eq(invitations.status, 'pending')))
      .returning({ id: invitations.id });
    if (!revoked.length) throw new NotFoundException('Not found');
  }

  async lookup(token: string): Promise<InvitationLookup> {
    const [row] = await this.db
      .select({ invitation: invitations, organizationName: organizations.name })
      .from(invitations)
      .innerJoin(organizations, eq(organizations.id, invitations.organizationId))
      .where(eq(invitations.tokenHash, hashToken(token)))
      .limit(1);
    if (!row || invitationState(row.invitation, new Date()) === 'expired') return { status: 'expired' };
    return { status: 'valid', organizationName: row.organizationName, email: row.invitation.email, role: row.invitation.role };
  }

  async accept(token: string, input: AcceptInvitationInput): Promise<SignedIn> {
    const passwordHash = await hashPassword(input.password);
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .select({ invitation: invitations, organizationName: organizations.name })
        .from(invitations)
        .innerJoin(organizations, eq(organizations.id, invitations.organizationId))
        .where(eq(invitations.tokenHash, hashToken(token)))
        .limit(1)
        .for('update', { of: invitations });
      if (!row || invitationState(row.invitation, new Date()) === 'expired') throw new GoneException('Invitation expired');
      const { invitation } = row;
      await assertEmailFree(tx, invitation.email);
      const [user] = await tx
        .insert(users)
        .values({ organizationId: invitation.organizationId, name: input.name, email: invitation.email, passwordHash, role: invitation.role })
        .returning();
      await tx.update(invitations).set({ status: 'accepted', acceptedAt: new Date() }).where(eq(invitations.id, invitation.id));
      const sessionToken = await openSession(tx, user!.id);
      return {
        token: sessionToken,
        me: toMe({ userId: user!.id, name: user!.name, email: user!.email, role: user!.role, organizationId: invitation.organizationId, organizationName: row.organizationName }),
      };
    });
  }
}
