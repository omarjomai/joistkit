import type { Volunteer, VolunteerInput } from '@app/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, ilike } from 'drizzle-orm';
import type { AuthContext } from '../common/auth.js';
import { InjectDb, type Database, type Tx } from '../db/database.js';
import { volunteerLog, volunteers } from '../db/schema.js';
import { volunteerChanges, type VolunteerFields } from './changes.js';

type Row = typeof volunteers.$inferSelect;

const toVolunteer = (row: Row): Volunteer => ({
  id: row.id,
  fullName: row.fullName,
  email: row.email,
  phone: row.phone,
  skills: row.skills,
  status: row.status,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const toFields = (input: VolunteerInput): VolunteerFields => ({
  fullName: input.fullName,
  email: input.email || null,
  phone: input.phone || null,
  skills: input.skills || null,
  status: input.status,
});

/** Escapes LIKE wildcards so a search for "50%" matches literally. */
const likePattern = (text: string): string => `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

@Injectable()
export class VolunteersService {
  constructor(@InjectDb() private readonly db: Database) {}

  async list(auth: AuthContext, search: string | undefined): Promise<Volunteer[]> {
    const rows = await this.db
      .select()
      .from(volunteers)
      .where(and(eq(volunteers.organizationId, auth.organizationId), search ? ilike(volunteers.fullName, likePattern(search)) : undefined))
      .orderBy(asc(volunteers.fullName));
    return rows.map(toVolunteer);
  }

  async get(auth: AuthContext, id: string): Promise<Volunteer> {
    return toVolunteer(await this.find(this.db, auth, id));
  }

  async create(auth: AuthContext, input: VolunteerInput): Promise<Volunteer> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.insert(volunteers).values({ ...toFields(input), organizationId: auth.organizationId }).returning();
      await this.log(tx, auth, row!, 'created', volunteerChanges(null, row!));
      return toVolunteer(row!);
    });
  }

  async update(auth: AuthContext, id: string, input: VolunteerInput): Promise<Volunteer> {
    return this.db.transaction(async (tx) => {
      const before = await this.find(tx, auth, id, true);
      const [row] = await tx
        .update(volunteers)
        .set({ ...toFields(input), updatedAt: new Date() })
        .where(and(eq(volunteers.id, id), eq(volunteers.organizationId, auth.organizationId)))
        .returning();
      const changes = volunteerChanges(before, row!);
      if (changes.length) await this.log(tx, auth, row!, 'updated', changes);
      return toVolunteer(row!);
    });
  }

  async remove(auth: AuthContext, id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const before = await this.find(tx, auth, id, true);
      await tx.delete(volunteers).where(and(eq(volunteers.id, id), eq(volunteers.organizationId, auth.organizationId)));
      await this.log(tx, auth, before, 'deleted', []);
    });
  }

  private async find(db: Database | Tx, auth: AuthContext, id: string, lock = false): Promise<Row> {
    const query = db
      .select()
      .from(volunteers)
      .where(and(eq(volunteers.id, id), eq(volunteers.organizationId, auth.organizationId)))
      .limit(1);
    const [row] = lock ? await query.for('update') : await query;
    if (!row) throw new NotFoundException('Not found');
    return row;
  }

  private async log(tx: Tx, auth: AuthContext, volunteer: Row, action: 'created' | 'updated' | 'deleted', changes: ReturnType<typeof volunteerChanges>): Promise<void> {
    await tx.insert(volunteerLog).values({
      organizationId: auth.organizationId,
      volunteerId: volunteer.id,
      volunteerName: volunteer.fullName,
      actorId: auth.userId,
      actorName: auth.name,
      action,
      changes,
    });
  }
}
