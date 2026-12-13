import { api, type Me, type PreferencesInput, type SignInInput, type SignUpInput } from '@app/contracts';
import { Body, Controller, Inject, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { clearSessionCookie, CurrentAuth, readCookie, SESSION_COOKIE, setSessionCookie, type AuthContext } from '../common/auth.js';
import { Op } from '../common/operation.js';
import { hashToken } from '../common/secrets.js';
import { ZodPipe } from '../common/validation.js';
import { CONFIG, type Config } from '../config.js';
import { AuthService, toMe } from './auth.service.js';

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  private get secure(): boolean {
    return this.config.appBaseUrl.startsWith('https://');
  }

  @Op('signUp')
  async signUp(@Body(new ZodPipe(api.signUp.body)) input: SignUpInput, @Res({ passthrough: true }) res: Response): Promise<Me> {
    const { me, token } = await this.auth.signUp(input);
    setSessionCookie(res, token, this.secure);
    return me;
  }

  @Op('signIn')
  async signIn(@Body(new ZodPipe(api.signIn.body)) input: SignInInput, @Res({ passthrough: true }) res: Response): Promise<Me> {
    const { me, token } = await this.auth.signIn(input);
    setSessionCookie(res, token, this.secure);
    return me;
  }

  @Op('signOut')
  async signOut(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const token = readCookie(req, SESSION_COOKIE);
    await this.auth.signOut(token ? hashToken(token) : undefined);
    clearSessionCookie(res, this.secure);
  }

  @Op('me')
  me(@CurrentAuth() auth: AuthContext): Me {
    return toMe(auth);
  }

  @Op('updatePreferences')
  updatePreferences(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(api.updatePreferences.body)) input: PreferencesInput): Promise<Me> {
    return this.auth.updatePreferences(auth, input);
  }
}
