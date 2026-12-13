import { roleLabels, type AddMemberInput, type Member, type PasswordLinkLookup } from '@app/contracts';
import { GoneException, Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { assertEmailFree } from '../auth/auth.service.js';
import type { AuthContext } from '../common/auth.js';
import { MailService } from '../common/mail.js';
import { hashPassword, hashToken, newToken } from '../common/secrets.js';
import { CONFIG, type Config } from '../config.js';
import { InjectDb, type Database } from '../db/database.js';
import { organizations, passwordLinks, users } from '../db/schema.js';
import { linkExpiry, linkState } from './password-link.js';

type UserRow = typeof users.$inferSelect;

const toMember = (u: UserRow): Member => ({ id: u.id, name: u.name, email: u.email, role: u.role, passwordSet: u.passwordHash !== null });

@Injectable()
export class MembersService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async list(auth: AuthContext): Promise<Member[]> {
    const rows = await this.db.select().from(users).where(eq(users.organizationId, auth.organizationId)).orderBy(asc(users.name));
    return rows.map(toMember);
  }

  async add(auth: AuthContext, input: AddMemberInput): Promise<Member> {
    const { token, hash } = newToken();
    const user = await this.db.transaction(async (tx) => {
      await assertEmailFree(tx, input.email);
      const [created] = await tx
        .insert(users)
        .values({ organizationId: auth.organizationId, name: input.name, email: input.email, passwordHash: null, role: input.role })
        .returning();
      await tx.insert(passwordLinks).values({ userId: created!.id, tokenHash: hash, expiresAt: linkExpiry(new Date()) });
      return created!;
    });
    await this.mail.send(
      input.email,
      `Set your password for ${auth.organizationName}`,
      [
        `${auth.name} added you to ${auth.organizationName} as ${roleLabels[input.role]}.`,
        '',
        `Set password: ${this.config.appBaseUrl}/set-password/${token}`,
        '',
        'The link works once and expires in 7 days. Then sign in with your email and new password.',
      ].join('\n'),
    );
    return toMember(user);
  }

  async lookup(token: string): Promise<PasswordLinkLookup> {
    const [row] = await this.db
      .select({ link: passwordLinks, email: users.email, organizationName: organizations.name })
      .from(passwordLinks)
      .innerJoin(users, eq(users.id, passwordLinks.userId))
      .innerJoin(organizations, eq(organizations.id, users.organizationId))
      .where(eq(passwordLinks.tokenHash, hashToken(token)))
      .limit(1);
    if (!row || linkState(row.link, new Date()) === 'expired') return { status: 'expired' };
    return { status: 'valid', email: row.email, organizationName: row.organizationName };
  }

  async setPassword(token: string, password: string): Promise<void> {
    const passwordHash = await hashPassword(password);
    await this.db.transaction(async (tx) => {
      const [link] = await tx.select().from(passwordLinks).where(eq(passwordLinks.tokenHash, hashToken(token))).limit(1).for('update');
      if (!link || linkState(link, new Date()) === 'expired') throw new GoneException('This link has expired');
      await tx.update(users).set({ passwordHash }).where(eq(users.id, link.userId));
      await tx.update(passwordLinks).set({ usedAt: new Date() }).where(and(eq(passwordLinks.id, link.id), isNull(passwordLinks.usedAt)));
    });
  }
}
