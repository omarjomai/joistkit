import type { ActivityDetail, ActivityInput, ActivitySummary } from '@app/contracts';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, count, eq, notInArray } from 'drizzle-orm';
import type { AuthContext } from '../common/auth.js';
import { InjectDb, type Database, type Tx } from '../db/database.js';
import { activities, activityVolunteers, volunteers } from '../db/schema.js';
import { assignmentProblem, isFull } from './assignment.js';

type Row = typeof activities.$inferSelect;

const toSummary = (row: Row, assignedCount: number): ActivitySummary => ({
  id: row.id,
  title: row.title,
  date: row.date,
  location: row.location,
  capacity: row.capacity,
  assignedCount,
  full: isFull(row.capacity, assignedCount),
});

@Injectable()
export class ActivitiesService {
  constructor(@InjectDb() private readonly db: Database) {}

  async list(auth: AuthContext): Promise<ActivitySummary[]> {
    const rows = await this.db
      .select({ activity: activities, assigned: count(activityVolunteers.volunteerId) })
      .from(activities)
      .leftJoin(activityVolunteers, eq(activityVolunteers.activityId, activities.id))
      .where(eq(activities.organizationId, auth.organizationId))
      .groupBy(activities.id)
      .orderBy(asc(activities.date), asc(activities.title));
    return rows.map((r) => toSummary(r.activity, r.assigned));
  }

  async get(auth: AuthContext, id: string): Promise<ActivityDetail> {
    return this.detail(this.db, await this.find(this.db, auth, id));
  }

  async create(auth: AuthContext, input: ActivityInput): Promise<ActivityDetail> {
    const [row] = await this.db.insert(activities).values({ ...input, organizationId: auth.organizationId }).returning();
    return this.detail(this.db, row!);
  }

  async update(auth: AuthContext, id: string, input: ActivityInput): Promise<ActivityDetail> {
    return this.db.transaction(async (tx) => {
      await this.find(tx, auth, id, true);
      const assigned = await this.assignedCount(tx, id);
      if (input.capacity < assigned) throw new ConflictException(`Capacity cannot be below the ${assigned} assigned volunteers`);
      const [row] = await tx
        .update(activities)
        .set({ ...input, updatedAt: new Date() })
        .where(and(eq(activities.id, id), eq(activities.organizationId, auth.organizationId)))
        .returning();
      return this.detail(tx, row!);
    });
  }

  async remove(auth: AuthContext, id: string): Promise<void> {
    await this.find(this.db, auth, id);
    await this.db.delete(activities).where(and(eq(activities.id, id), eq(activities.organizationId, auth.organizationId)));
  }

  async assign(auth: AuthContext, id: string, volunteerId: string): Promise<ActivityDetail> {
    return this.db.transaction(async (tx) => {
      // Locking the activity row serializes assignments, so capacity cannot be exceeded.
      const activity = await this.find(tx, auth, id, true);
      const [volunteer] = await tx
        .select({ status: volunteers.status })
        .from(volunteers)
        .where(and(eq(volunteers.id, volunteerId), eq(volunteers.organizationId, auth.organizationId)))
        .limit(1);
      if (!volunteer) throw new NotFoundException('Not found');
      const [existing] = await tx
        .select({ id: activityVolunteers.volunteerId })
        .from(activityVolunteers)
        .where(and(eq(activityVolunteers.activityId, id), eq(activityVolunteers.volunteerId, volunteerId)))
        .limit(1);
      const problem = assignmentProblem({
        capacity: activity.capacity,
        assignedCount: await this.assignedCount(tx, id),
        volunteerStatus: volunteer.status,
        alreadyAssigned: Boolean(existing),
      });
      if (problem) throw new ConflictException(problem);
      await tx.insert(activityVolunteers).values({ activityId: id, volunteerId });
      return this.detail(tx, activity);
    });
  }

  async unassign(auth: AuthContext, id: string, volunteerId: string): Promise<void> {
    await this.find(this.db, auth, id);
    const removed = await this.db
      .delete(activityVolunteers)
      .where(and(eq(activityVolunteers.activityId, id), eq(activityVolunteers.volunteerId, volunteerId)))
      .returning({ id: activityVolunteers.volunteerId });
    if (!removed.length) throw new NotFoundException('Not found');
  }

  private async find(db: Database | Tx, auth: AuthContext, id: string, lock = false): Promise<Row> {
    const query = db
      .select()
      .from(activities)
      .where(and(eq(activities.id, id), eq(activities.organizationId, auth.organizationId)))
      .limit(1);
    const [row] = lock ? await query.for('update') : await query;
    if (!row) throw new NotFoundException('Not found');
    return row;
  }

  private async assignedCount(db: Database | Tx, id: string): Promise<number> {
    const [row] = await db.select({ n: count() }).from(activityVolunteers).where(eq(activityVolunteers.activityId, id));
    return row?.n ?? 0;
  }

  private async detail(db: Database | Tx, row: Row): Promise<ActivityDetail> {
    const assigned = await db
      .select({ id: volunteers.id, fullName: volunteers.fullName })
      .from(activityVolunteers)
      .innerJoin(volunteers, eq(volunteers.id, activityVolunteers.volunteerId))
      .where(eq(activityVolunteers.activityId, row.id))
      .orderBy(asc(volunteers.fullName));
    const full = isFull(row.capacity, assigned.length);
    const assignable = full
      ? []
      : await db
          .select({ id: volunteers.id, fullName: volunteers.fullName })
          .from(volunteers)
          .where(
            and(
              eq(volunteers.organizationId, row.organizationId),
              eq(volunteers.status, 'active'),
              assigned.length ? notInArray(volunteers.id, assigned.map((a) => a.id)) : undefined,
            ),
          )
          .orderBy(asc(volunteers.fullName));
    return { ...toSummary(row, assigned.length), assigned, assignable };
  }
}
