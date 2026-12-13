import type { Me, PreferencesInput, SignInInput, SignUpInput } from '@app/contracts';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { AuthContext } from '../common/auth.js';
import { authFields, sessionExpiry } from '../common/auth.js';
import { hashPassword, newToken, verifyPassword } from '../common/secrets.js';
import { InjectDb, type Database, type Tx } from '../db/database.js';
import { organizations, sessions, users } from '../db/schema.js';

export interface SignedIn {
  me: Me;
  token: string;
}

type MeFields = Pick<AuthContext, 'userId' | 'name' | 'email' | 'language' | 'role' | 'organizationId' | 'organizationName'>;

export const toMe = (auth: MeFields): Me => ({
  user: { id: auth.userId, name: auth.name, email: auth.email, language: auth.language },
  organization: { id: auth.organizationId, name: auth.organizationName },
  role: auth.role,
});

@Injectable()
export class AuthService {
  constructor(@InjectDb() private readonly db: Database) {}

  /** Creates the agency and its owner, and opens a session. */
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
      return { token, me: toMe(authFields(user!, org!.name)) };
    });
  }

  async signIn(input: SignInInput): Promise<SignedIn> {
    const [row] = await this.db
      .select({ user: users, organizationName: organizations.name })
      .from(users)
      .innerJoin(organizations, eq(organizations.id, users.organizationId))
      .where(eq(users.email, input.email))
      .limit(1);
    if (!row || !(await verifyPassword(input.password, row.user.passwordHash))) {
      throw new UnauthorizedException('Wrong email or password');
    }
    const token = await openSession(this.db, row.user.id);
    return { token, me: toMe(authFields(row.user, row.organizationName)) };
  }

  async signOut(sessionId: string | undefined): Promise<void> {
    if (sessionId) await this.db.delete(sessions).where(eq(sessions.id, sessionId));
  }

  /** Saves the language on the user, so it is applied again at the next sign-in. */
  async updatePreferences(auth: AuthContext, input: PreferencesInput): Promise<Me> {
    await this.db.update(users).set({ language: input.language }).where(eq(users.id, auth.userId));
    return toMe({ ...auth, language: input.language });
  }
}

async function assertEmailFree(tx: Tx, email: string): Promise<void> {
  const [existing] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) throw new ConflictException('This email already has an account');
}

async function openSession(tx: Tx | Database, userId: string): Promise<string> {
  const { token, hash } = newToken();
  await tx.insert(sessions).values({ id: hash, userId, expiresAt: sessionExpiry() });
  return token;
}
