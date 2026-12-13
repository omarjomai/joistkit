// Session lookup for every request: routes are private unless declared public.
import type { Language, Operation, Role } from '@app/contracts';
import { createParamDecorator, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { and, eq, gt } from 'drizzle-orm';
import type { Request, Response } from 'express';
import { InjectDb, type Database } from '../db/database.js';
import { organizations, sessions, users } from '../db/schema.js';
import { OPERATION, PUBLIC_ROUTE } from './operation.js';
import { hashToken } from './secrets.js';

export interface AuthContext {
  userId: string;
  name: string;
  email: string;
  language: Language;
  role: Role;
  organizationId: string;
  organizationName: string;
  sessionId: string;
}

export const SESSION_COOKIE = 'sid';
const SESSION_DAYS = 30;

type AuthedRequest = Request & { auth?: AuthContext };

/** A cookie's value. A malformed one (bad percent-encoding) counts as absent: no session, never a 500. */
export function readCookie(req: Pick<Request, 'headers'>, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key !== name) continue;
    try {
      return decodeURIComponent(value.join('='));
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function setSessionCookie(res: Response, token: string, secure: boolean): void {
  res.cookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: SESSION_DAYS * 24 * 3600 * 1000 });
}

export function clearSessionCookie(res: Response, secure: boolean): void {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure, path: '/' });
}

export const sessionExpiry = (): Date => new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);

/** What the app knows about a signed-in user, from the user row; the guard adds the session. */
export const authFields = (user: typeof users.$inferSelect, organizationName: string): Omit<AuthContext, 'sessionId'> => ({
  userId: user.id,
  name: user.name,
  email: user.email,
  language: user.language,
  role: user.role,
  organizationId: user.organizationId,
  organizationName,
});

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectDb() private readonly db: Database,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const op = this.reflector.get<Operation | undefined>(OPERATION, context.getHandler());
    const isPublic = op?.public === true || this.reflector.get<boolean>(PUBLIC_ROUTE, context.getHandler()) === true;

    req.auth = await this.lookup(readCookie(req, SESSION_COOKIE));
    if (!isPublic && !req.auth) throw new UnauthorizedException('Sign in first');
    return true;
  }

  private async lookup(token: string | undefined): Promise<AuthContext | undefined> {
    if (!token) return undefined;
    const sessionId = hashToken(token);
    const [row] = await this.db
      .select({ user: users, organizationName: organizations.name })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .innerJoin(organizations, eq(organizations.id, users.organizationId))
      .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, new Date())))
      .limit(1);
    if (!row) return undefined;
    return { ...authFields(row.user, row.organizationName), sessionId };
  }
}

/** The signed-in user; only use on routes that are not public. */
export const CurrentAuth = createParamDecorator((_data: unknown, context: ExecutionContext): AuthContext => {
  const auth = context.switchToHttp().getRequest<AuthedRequest>().auth;
  if (!auth) throw new UnauthorizedException('Sign in first');
  return auth;
});
