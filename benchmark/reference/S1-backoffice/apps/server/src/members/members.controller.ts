import { api, type AcceptInvitationInput, type Invitation, type InvitationLookup, type InviteInput, type Me, type MembersOverview } from '@app/contracts';
import { Body, Controller, Inject, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentAuth, setSessionCookie, type AuthContext } from '../common/auth.js';
import { Op } from '../common/operation.js';
import { IdPipe, ZodPipe } from '../common/validation.js';
import { CONFIG, type Config } from '../config.js';
import { MembersService } from './members.service.js';

@Controller()
export class MembersController {
  constructor(
    private readonly members: MembersService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Op('members')
  overview(@CurrentAuth() auth: AuthContext): Promise<MembersOverview> {
    return this.members.overview(auth);
  }

  @Op('invite')
  invite(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(api.invite.body)) input: InviteInput): Promise<Invitation> {
    return this.members.invite(auth, input);
  }

  @Op('revokeInvitation')
  revoke(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<void> {
    return this.members.revoke(auth, id);
  }

  @Op('lookupInvitation')
  lookup(@Param('token') token: string): Promise<InvitationLookup> {
    return this.members.lookup(token);
  }

  @Op('acceptInvitation')
  async accept(
    @Param('token') token: string,
    @Body(new ZodPipe(api.acceptInvitation.body)) input: AcceptInvitationInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Me> {
    const { me, token: sessionToken } = await this.members.accept(token, input);
    setSessionCookie(res, sessionToken, this.config.appBaseUrl.startsWith('https://'));
    return me;
  }
}
