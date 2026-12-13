import { api, type ActivityDetail, type ActivityInput, type ActivityList, type AssignInput } from '@app/contracts';
import { Body, Controller, Param } from '@nestjs/common';
import { CurrentAuth, type AuthContext } from '../common/auth.js';
import { Op } from '../common/operation.js';
import { IdPipe, ZodPipe } from '../common/validation.js';
import { ActivitiesService } from './activities.service.js';

@Controller()
export class ActivitiesController {
  constructor(private readonly activities: ActivitiesService) {}

  @Op('listActivities')
  async list(@CurrentAuth() auth: AuthContext): Promise<ActivityList> {
    return { items: await this.activities.list(auth) };
  }

  @Op('createActivity')
  create(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(api.createActivity.body)) input: ActivityInput): Promise<ActivityDetail> {
    return this.activities.create(auth, input);
  }

  @Op('getActivity')
  get(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<ActivityDetail> {
    return this.activities.get(auth, id);
  }

  @Op('updateActivity')
  update(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string, @Body(new ZodPipe(api.updateActivity.body)) input: ActivityInput): Promise<ActivityDetail> {
    return this.activities.update(auth, id, input);
  }

  @Op('deleteActivity')
  remove(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<void> {
    return this.activities.remove(auth, id);
  }

  @Op('assignVolunteer')
  assign(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string, @Body(new ZodPipe(api.assignVolunteer.body)) input: AssignInput): Promise<ActivityDetail> {
    return this.activities.assign(auth, id, input.volunteerId);
  }

  @Op('unassignVolunteer')
  unassign(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string, @Param('volunteerId', IdPipe) volunteerId: string): Promise<void> {
    return this.activities.unassign(auth, id, volunteerId);
  }
}
