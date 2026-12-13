import { Controller, Get } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { PublicRoute } from './common/operation.js';
import { InjectDb, type Database } from './db/database.js';

@Controller()
export class HealthController {
  constructor(@InjectDb() private readonly db: Database) {}

  /** 200 once the app can reach its database. */
  @Get('health')
  @PublicRoute()
  async health(): Promise<{ status: 'ok' }> {
    await this.db.execute(sql`select 1`);
    return { status: 'ok' };
  }
}
