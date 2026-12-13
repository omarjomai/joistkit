import { statusLabels, type AuctionDetail, type AuctionInput, type AuctionStatus, type AuctionSummary, type Bid } from '@app/contracts';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, max, ne, type SQL } from 'drizzle-orm';
import type { AuthContext } from '../common/auth.js';
import { MailService } from '../common/mail.js';
import { CONFIG, type Config } from '../config.js';
import { InjectDb, type Database, type Tx } from '../db/database.js';
import { auctions, bids, users } from '../db/schema.js';
import { bidProblem, minimumBid, transitions, type Transition } from './rules.js';

type Row = typeof auctions.$inferSelect;

export interface Email {
  to: string;
  subject: string;
  text: string;
}

const toSummary = (row: Row, highest: number | null): AuctionSummary => ({
  id: row.id,
  title: row.title,
  status: row.status,
  startingPrice: row.startingPrice,
  bidIncrement: row.bidIncrement,
  endsAt: row.endsAt.toISOString(),
  highestBid: highest,
});

@Injectable()
export class AuctionsService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async list(auth: AuthContext, status: AuctionStatus | undefined): Promise<AuctionSummary[]> {
    const rows = await this.db
      .select({ auction: auctions, highestBid: max(bids.amount) })
      .from(auctions)
      .leftJoin(bids, eq(bids.auctionId, auctions.id))
      .where(and(this.visibleTo(auth), status ? eq(auctions.status, status) : undefined))
      .groupBy(auctions.id)
      .orderBy(desc(auctions.createdAt));
    return rows.map((r) => toSummary(r.auction, r.highestBid));
  }

  async get(auth: AuthContext, id: string): Promise<AuctionDetail> {
    return this.detail(this.db, await this.find(this.db, auth, id));
  }

  async create(auth: AuthContext, input: AuctionInput): Promise<AuctionDetail> {
    const [row] = await this.db
      .insert(auctions)
      .values({ ...input, endsAt: new Date(input.endsAt), organizationId: auth.organizationId, createdById: auth.userId })
      .returning();
    return this.detail(this.db, row!);
  }

  async transition(auth: AuthContext, id: string, move: Transition): Promise<AuctionDetail> {
    const { from, to } = transitions[move];
    const { auction, email } = await this.db.transaction(async (tx) => {
      const row = await this.find(tx, auth, id, true);
      if (row.status !== from) throw new ConflictException(`Only a ${statusLabels[from]} auction can become ${statusLabels[to]}`);
      if (move === 'close') return this.closeLocked(tx, row, false);
      const [updated] = await tx.update(auctions).set({ status: to }).where(eq(auctions.id, row.id)).returning();
      return { auction: updated!, email: null };
    });
    if (email) await this.notify(email);
    return this.detail(this.db, auction);
  }

  async placeBid(auth: AuthContext, id: string, amount: number): Promise<AuctionDetail> {
    const { auction, email } = await this.db.transaction(async (tx) => {
      // The row lock puts concurrent bids on one auction in line: each sees the bid before it.
      const row = await this.find(tx, auth, id, true);
      const previous = await this.highest(tx, row.id);
      const problem = bidProblem(row, previous?.amount ?? null, amount, new Date());
      if (problem) throw new ConflictException(problem);
      await tx.insert(bids).values({ auctionId: row.id, bidderId: auth.userId, amount });
      const outbid: Email | null =
        previous && previous.bidderId !== auth.userId
          ? {
              to: previous.bidderEmail,
              subject: `You were outbid on ${row.title}`,
              text: [
                `Someone bid ${amount} on "${row.title}", above your bid of ${previous.amount}.`,
                `Bid at least ${minimumBid(row, amount)} to take the lead: ${this.auctionUrl(row.id)}`,
              ].join('\n'),
            }
          : null;
      return { auction: row, email: outbid };
    });
    if (email) await this.notify(email);
    return this.detail(this.db, auction);
  }

  /**
   * Closes a live auction the caller has locked; the highest bidder wins. Manual and automatic
   * closes both come here so they end the same way. Returns the email to send once committed.
   */
  async closeLocked(tx: Tx, row: Row, automatic: boolean): Promise<{ auction: Row; email: Email | null }> {
    const top = await this.highest(tx, row.id);
    const [auction] = await tx
      .update(auctions)
      .set({ status: 'closed', winnerId: top?.bidderId ?? null, closedAt: new Date(), closedAutomatically: automatic })
      .where(eq(auctions.id, row.id))
      .returning();
    const email: Email | null = top
      ? {
          to: top.bidderEmail,
          subject: `You won ${row.title}`,
          text: `You won "${row.title}" with your bid of ${top.amount}.\n\n${this.auctionUrl(row.id)}`,
        }
      : null;
    return { auction: auction!, email };
  }

  /** Notifications never undo what was committed: a failed email is logged, not returned as an error. */
  async notify(email: Email): Promise<void> {
    try {
      await this.mail.send(email.to, email.subject, email.text);
    } catch (err) {
      console.error(`Could not send "${email.subject}" to ${email.to}`, err);
    }
  }

  private auctionUrl(id: string): string {
    return `${this.config.appBaseUrl}/auctions/${id}`;
  }

  /** Each house only sees its own auctions; bidders never see drafts. */
  private visibleTo(auth: AuthContext): SQL | undefined {
    return and(eq(auctions.organizationId, auth.organizationId), auth.role === 'bidder' ? ne(auctions.status, 'draft') : undefined);
  }

  private async find(db: Database | Tx, auth: AuthContext, id: string, lock = false): Promise<Row> {
    const query = db
      .select()
      .from(auctions)
      .where(and(eq(auctions.id, id), this.visibleTo(auth)))
      .limit(1);
    const [row] = lock ? await query.for('update') : await query;
    if (!row) throw new NotFoundException('Not found');
    return row;
  }

  private async highest(db: Database | Tx, auctionId: string) {
    const [top] = await db
      .select({ amount: bids.amount, bidderId: bids.bidderId, bidderEmail: users.email })
      .from(bids)
      .innerJoin(users, eq(users.id, bids.bidderId))
      .where(eq(bids.auctionId, auctionId))
      .orderBy(desc(bids.amount))
      .limit(1);
    return top;
  }

  private async detail(db: Database | Tx, row: Row): Promise<AuctionDetail> {
    const bidRows = await db
      .select({ bid: bids, bidderName: users.name })
      .from(bids)
      .innerJoin(users, eq(users.id, bids.bidderId))
      .where(eq(bids.auctionId, row.id))
      .orderBy(desc(bids.amount));
    const list: Bid[] = bidRows.map((r) => ({ id: r.bid.id, amount: r.bid.amount, bidderName: r.bidderName, placedAt: r.bid.placedAt.toISOString() }));
    const highest = list[0]?.amount ?? null;
    const winner = row.winnerId ? bidRows.find((r) => r.bid.bidderId === row.winnerId) : undefined;
    return {
      ...toSummary(row, highest),
      description: row.description,
      minimumBid: minimumBid(row, highest),
      bids: list,
      winnerName: winner?.bidderName ?? null,
      closedAutomatically: row.closedAutomatically,
    };
  }
}
