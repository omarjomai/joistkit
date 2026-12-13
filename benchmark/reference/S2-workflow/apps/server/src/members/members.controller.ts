import { api, type AddMemberInput, type Member, type MemberList, type PasswordLinkLookup, type SetPasswordInput } from '@app/contracts';
import { Body, Controller, Param } from '@nestjs/common';
import { CurrentAuth, type AuthContext } from '../common/auth.js';
import { Op } from '../common/operation.js';
import { ZodPipe } from '../common/validation.js';
import { MembersService } from './members.service.js';

@Controller()
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Op('listMembers')
  async list(@CurrentAuth() auth: AuthContext): Promise<MemberList> {
    return { items: await this.members.list(auth) };
  }

  @Op('addMember')
  add(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(api.addMember.body)) input: AddMemberInput): Promise<Member> {
    return this.members.add(auth, input);
  }

  @Op('lookupPasswordLink')
  lookup(@Param('token') token: string): Promise<PasswordLinkLookup> {
    return this.members.lookup(token);
  }

  @Op('setPassword')
  setPassword(@Param('token') token: string, @Body(new ZodPipe(api.setPassword.body)) input: SetPasswordInput): Promise<void> {
    return this.members.setPassword(token, input.password);
  }
}
