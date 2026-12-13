import type { Me, SignInInput, SignUpInput } from '@app/contracts';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { AuthContext } from '../common/auth.js';
import { sessionExpiry } from '../common/auth.js';
import { hashPassword, newToken, verifyPassword } from '../common/secrets.js';
import { InjectDb, type Database, type Tx } from '../db/database.js';
import { organizations, sessions, users } from '../db/schema.js';

export interface SignedIn {
  me: Me;
  token: string;
}

export const toMe = (auth: Pick<AuthContext, 'userId' | 'name' | 'email' | 'role' | 'organizationId' | 'organizationName'>): Me => ({
  user: { id: auth.userId, name: auth.name, email: auth.email },
  organization: { id: auth.organizationId, name: auth.organizationName },
  role: auth.role,
});

@Injectable()
export class AuthService {
  constructor(@InjectDb() private readonly db: Database) {}

  async signUp(input: SignUpInput): Promise<SignedIn> {
    const passwordHash = await hashPassword(input.password);
    return this.db.transaction(async (tx) => {
      await assertEmailFree(tx, input.email);
      const [org] = await tx.insert(organizations).values({ name: input.organizationName }).returning();
      const [user] = await tx
        .insert(users)
        .values({ organizationId: org!.id, name: input.name, email: input.email, passwordHash, role: 'owner' })
        .returning();
      const token = await openSession(tx, user!.id);
      return { token, me: toMe({ userId: user!.id, name: user!.name, email: user!.email, role: 'owner', organizationId: org!.id, organizationName: org!.name }) };
    });
  }

  async signIn(input: SignInInput): Promise<SignedIn> {
    const [row] = await this.db
      .select({ user: users, organizationName: organizations.name })
      .from(users)
      .innerJoin(organizations, eq(organizations.id, users.organizationId))
      .where(eq(users.email, input.email))
      .limit(1);
    // Members who have not set a password yet cannot sign in; same answer as a wrong password.
    const hash = row?.user.passwordHash;
    if (!row || !hash || !(await verifyPassword(input.password, hash))) {
      throw new UnauthorizedException('Wrong email or password');
    }
    const { user } = row;
    const token = await openSession(this.db, user.id);
    return { token, me: toMe({ userId: user.id, name: user.name, email: user.email, role: user.role, organizationId: user.organizationId, organizationName: row.organizationName }) };
  }

  async signOut(sessionId: string | undefined): Promise<void> {
    if (sessionId) await this.db.delete(sessions).where(eq(sessions.id, sessionId));
  }
}

export async function assertEmailFree(tx: Tx | Database, email: string): Promise<void> {
  const [existing] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) throw new ConflictException('This email already has an account');
}

export async function openSession(tx: Tx | Database, userId: string): Promise<string> {
  const { token, hash } = newToken();
  await tx.insert(sessions).values({ id: hash, userId, expiresAt: sessionExpiry() });
  return token;
}
