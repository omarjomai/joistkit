// Auction rules that do not need the database: the state machine and what makes a bid acceptable.
import type { AuctionStatus } from '@app/contracts';

/** The only moves an auction can make, each through its own action. */
export const transitions = {
  publish: { from: 'draft', to: 'published' },
  start: { from: 'published', to: 'live' },
  close: { from: 'live', to: 'closed' },
} as const satisfies Record<string, { from: AuctionStatus; to: AuctionStatus }>;

export type Transition = keyof typeof transitions;

export interface PricedAuction {
  status: AuctionStatus;
  startingPrice: number;
  bidIncrement: number;
  endsAt: Date;
}

/** The first bid must reach the starting price; every later one must beat the highest by the increment. */
export function minimumBid(auction: Pick<PricedAuction, 'startingPrice' | 'bidIncrement'>, highestBid: number | null): number {
  return highestBid === null ? auction.startingPrice : highestBid + auction.bidIncrement;
}

/** Why a bid is refused, or null when it is acceptable. */
export function bidProblem(auction: PricedAuction, highestBid: number | null, amount: number, now: Date): string | null {
  if (auction.status !== 'live') return 'Bidding is not open';
  if (now.getTime() >= auction.endsAt.getTime()) return 'This auction has ended';
  const minimum = minimumBid(auction, highestBid);
  if (amount < minimum) return `Bid at least ${minimum}`;
  return null;
}
