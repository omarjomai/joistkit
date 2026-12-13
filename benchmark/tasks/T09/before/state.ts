// What closed-auctions.spec.ts saves on the start state and ../acceptance/existing.spec.ts loads after
// the change (tasks/_support/before.ts). Not a spec: Playwright only runs *.spec.ts files.
export const CLOSED_BEFORE_CHANGE = 'closedBeforeChange';

export interface ClosedBeforeChange {
  owner: { email: string; password: string };
  /** Name of the bidder who won `withWinner`. */
  winnerName: string;
  /** Title of the auction closed with a winning bid. */
  withWinner: string;
  /** Title of the auction closed without bids. */
  withoutBids: string;
}
