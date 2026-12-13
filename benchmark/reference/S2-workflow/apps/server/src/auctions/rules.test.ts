import { describe, expect, it } from 'vitest';
import { bidProblem, minimumBid } from './rules.js';

const now = new Date('2026-10-01T10:00:00Z');
const live = { status: 'live' as const, startingPrice: 100, bidIncrement: 10, endsAt: new Date('2026-10-01T12:00:00Z') };

describe('minimumBid', () => {
  it('is the starting price first, then the highest bid plus the increment', () => {
    expect(minimumBid(live, null)).toBe(100);
    expect(minimumBid(live, 130)).toBe(140);
  });
});

describe('bidProblem', () => {
  it('accepts bids at or above the minimum while live', () => {
    expect(bidProblem(live, null, 100, now)).toBeNull();
    expect(bidProblem(live, 100, 110, now)).toBeNull();
  });

  it('refuses bids below the minimum', () => {
    expect(bidProblem(live, null, 99, now)).toBe('Bid at least 100');
    expect(bidProblem(live, 100, 105, now)).toBe('Bid at least 110');
  });

  it('refuses bids outside the live state and after the end time', () => {
    expect(bidProblem({ ...live, status: 'published' }, null, 100, now)).toBe('Bidding is not open');
    expect(bidProblem({ ...live, status: 'closed' }, null, 100, now)).toBe('Bidding is not open');
    expect(bidProblem(live, null, 100, live.endsAt)).toBe('This auction has ended');
  });
});
