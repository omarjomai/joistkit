import type { ActivityLog } from '@app/contracts';
import { Controller } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { CurrentAuth, type AuthContext } from '../common/auth.js';
import { Op } from '../common/operation.js';
import { InjectDb, type Database } from '../db/database.js';
import { volunteerLog } from '../db/schema.js';

@Controller()
export class ActivityLogController {
  constructor(@InjectDb() private readonly db: Database) {}

  @Op('activityLog')
  async list(@CurrentAuth() auth: AuthContext): Promise<ActivityLog> {
    const rows = await this.db
      .select()
      .from(volunteerLog)
      .where(eq(volunteerLog.organizationId, auth.organizationId))
      .orderBy(desc(volunteerLog.at))
      .limit(500);
    return {
      items: rows.map((r) => ({ id: r.id, action: r.action, volunteerName: r.volunteerName, actorName: r.actorName, at: r.at.toISOString(), changes: r.changes })),
    };
  }
}
