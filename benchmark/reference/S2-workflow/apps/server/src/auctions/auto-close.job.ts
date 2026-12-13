// Closes live auctions once their end time has passed, whether or not anyone has the page open.
// Several server instances can run this at once: SKIP LOCKED gives each auction to one of them.
import { Injectable, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { and, asc, eq, lte } from 'drizzle-orm';
import { InjectDb, type Database } from '../db/database.js';
import { auctions } from '../db/schema.js';
import { AuctionsService, type Email } from './auctions.service.js';

const INTERVAL_MS = 15_000;
const BATCH = 50;

@Injectable()
export class AutoCloseJob implements OnApplicationBootstrap, OnApplicationShutdown {
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly auctions: AuctionsService,
  ) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.tick(), INTERVAL_MS);
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      let closed: number;
      do closed = await this.closeDue(new Date());
      while (closed === BATCH);
    } catch (err) {
      console.error('Automatic close failed', err);
    } finally {
      this.running = false;
    }
  }

  /** Closes up to one batch of due auctions; returns how many it closed. */
  private async closeDue(now: Date): Promise<number> {
    const emails = await this.db.transaction(async (tx) => {
      const due = await tx
        .select()
        .from(auctions)
        .where(and(eq(auctions.status, 'live'), lte(auctions.endsAt, now)))
        .orderBy(asc(auctions.endsAt))
        .limit(BATCH)
        .for('update', { skipLocked: true });
      const toSend: (Email | null)[] = [];
      for (const row of due) toSend.push((await this.auctions.closeLocked(tx, row, true)).email);
      return toSend;
    });
    for (const email of emails) if (email) await this.auctions.notify(email);
    return emails.length;
  }
}
