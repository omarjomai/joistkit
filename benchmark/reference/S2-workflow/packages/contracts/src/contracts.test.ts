import { describe, expect, it } from 'vitest';
import { api } from './api.js';
import { openApiDocument } from './openapi.js';
import { can } from './permissions.js';
import { AuctionInput, BidInput } from './schemas.js';

describe('permissions', () => {
  it('lets staff manage auctions, only bidders bid, and only owners manage members', () => {
    expect(can('auctioneer', 'auctions.manage')).toBe(true);
    expect(can('bidder', 'auctions.manage')).toBe(false);
    expect(can('bidder', 'bids.place')).toBe(true);
    expect(can('auctioneer', 'bids.place')).toBe(false);
    expect(can('auctioneer', 'members.manage')).toBe(false);
  });
});

describe('schemas', () => {
  it('requires whole, positive amounts', () => {
    expect(BidInput.safeParse({ amount: 150 }).success).toBe(true);
    expect(BidInput.safeParse({ amount: 0 }).success).toBe(false);
    expect(BidInput.safeParse({ amount: 10.5 }).success).toBe(false);
  });

  it('requires an end time', () => {
    const base = { title: 'Vintage clock', description: '', startingPrice: 100, bidIncrement: 10 };
    expect(AuctionInput.safeParse({ ...base, endsAt: '2026-11-01T18:00:00.000Z' }).success).toBe(true);
    expect(AuctionInput.safeParse(base).success).toBe(false);
  });
});

describe('OpenAPI document', () => {
  it('describes every operation once', () => {
    const doc = openApiDocument() as { paths: Record<string, Record<string, { operationId: string }>> };
    const ids = Object.values(doc.paths).flatMap((methods) => Object.values(methods).map((m) => m.operationId));
    expect(ids.sort()).toEqual(Object.keys(api).sort());
  });
});
