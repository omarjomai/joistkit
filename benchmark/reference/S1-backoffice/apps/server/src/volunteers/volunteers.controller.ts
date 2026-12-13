import { api, type Volunteer, type VolunteerInput, type VolunteerList } from '@app/contracts';
import { Body, Controller, Param, Query } from '@nestjs/common';
import { CurrentAuth, type AuthContext } from '../common/auth.js';
import { Op } from '../common/operation.js';
import { IdPipe, ZodPipe } from '../common/validation.js';
import { VolunteersService } from './volunteers.service.js';

@Controller()
export class VolunteersController {
  constructor(private readonly volunteers: VolunteersService) {}

  @Op('listVolunteers')
  async list(@CurrentAuth() auth: AuthContext, @Query(new ZodPipe(api.listVolunteers.query)) query: { search?: string }): Promise<VolunteerList> {
    return { items: await this.volunteers.list(auth, query.search || undefined) };
  }

  @Op('createVolunteer')
  create(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(api.createVolunteer.body)) input: VolunteerInput): Promise<Volunteer> {
    return this.volunteers.create(auth, input);
  }

  @Op('getVolunteer')
  get(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<Volunteer> {
    return this.volunteers.get(auth, id);
  }

  @Op('updateVolunteer')
  update(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string, @Body(new ZodPipe(api.updateVolunteer.body)) input: VolunteerInput): Promise<Volunteer> {
    return this.volunteers.update(auth, id, input);
  }

  @Op('deleteVolunteer')
  remove(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<void> {
    return this.volunteers.remove(auth, id);
  }
}
