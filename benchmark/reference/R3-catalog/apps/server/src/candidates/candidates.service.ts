import type { BulkStatusInput, BulkStatusResult, Candidate, CandidateFilters, CandidateInput } from '@app/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { AuthContext } from '../common/auth.js';
import { InjectDb, type Database } from '../db/database.js';
import { candidates } from '../db/schema.js';
import { planBulkStatus } from './bulk-status.js';
import { candidateFilter } from './filters.js';

type Row = typeof candidates.$inferSelect;

const toCandidate = (row: Row): Candidate => ({
  id: row.id,
  fullName: row.fullName,
  nationality: row.nationality,
  age: row.age,
  yearsOfExperience: row.yearsOfExperience,
  languages: row.languages,
  monthlySalary: row.monthlySalary,
  status: row.status,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

@Injectable()
export class CandidatesService {
  constructor(@InjectDb() private readonly db: Database) {}

  async list(auth: AuthContext, filters: CandidateFilters): Promise<Candidate[]> {
    const rows = await this.db
      .select()
      .from(candidates)
      .where(candidateFilter(auth.organizationId, filters))
      .orderBy(asc(candidates.fullName), asc(candidates.id));
    return rows.map(toCandidate);
  }

  async get(auth: AuthContext, id: string): Promise<Candidate> {
    const [row] = await this.db.select().from(candidates).where(this.own(auth, id)).limit(1);
    if (!row) throw new NotFoundException('Not found');
    return toCandidate(row);
  }

  /** New candidates are Available. */
  async create(auth: AuthContext, input: CandidateInput): Promise<Candidate> {
    const [row] = await this.db
      .insert(candidates)
      .values({ ...input, organizationId: auth.organizationId, status: 'available' })
      .returning();
    return toCandidate(row!);
  }

  async hire(auth: AuthContext, id: string): Promise<Candidate> {
    const [row] = await this.db.update(candidates).set({ status: 'hired', updatedAt: new Date() }).where(this.own(auth, id)).returning();
    if (!row) throw new NotFoundException('Not found');
    return toCandidate(row);
  }

  /**
   * Sets the status of every selected candidate in one transaction; Hired ones are skipped. An id
   * the agency does not have (another agency's candidate) makes it 404 and nothing changes.
   */
  async setStatuses(auth: AuthContext, input: BulkStatusInput): Promise<BulkStatusResult> {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .select({ id: candidates.id, status: candidates.status })
        .from(candidates)
        .where(and(eq(candidates.organizationId, auth.organizationId), inArray(candidates.id, input.ids)))
        .orderBy(asc(candidates.id))
        .for('update');
      const plan = planBulkStatus(rows, input.ids);
      // Thrown inside the transaction, so it rolls back.
      if (plan.missing.length) throw new NotFoundException('Not found');
      if (plan.update.length) {
        await tx
          .update(candidates)
          .set({ status: input.status, updatedAt: new Date() })
          .where(and(eq(candidates.organizationId, auth.organizationId), inArray(candidates.id, plan.update)));
      }
      return { updated: plan.update.length, skipped: plan.skipped.length };
    });
  }

  private own(auth: AuthContext, id: string) {
    return and(eq(candidates.id, id), eq(candidates.organizationId, auth.organizationId));
  }
}
