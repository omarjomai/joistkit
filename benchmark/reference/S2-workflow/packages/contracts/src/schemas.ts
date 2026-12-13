// Zod schemas shared by the server (validation, OpenAPI) and the web forms.
import { z } from 'zod';

export const Role = z.enum(['owner', 'auctioneer', 'bidder']);
export type Role = z.infer<typeof Role>;

export const MemberRole = z.enum(['auctioneer', 'bidder']);
export type MemberRole = z.infer<typeof MemberRole>;

export const roleLabels: Record<Role, string> = { owner: 'Owner', auctioneer: 'Auctioneer', bidder: 'Bidder' };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// `abort` stops at a too-long value, so the pattern never runs on long input (it is slow on some).
export const Email = z.string().trim().toLowerCase().max(254, { abort: true }).regex(EMAIL_PATTERN, 'Enter a valid email address');
const Name = z.string().trim().min(1, 'Required').max(120);
const Password = z.string().min(8, 'Use at least 8 characters').max(200);
const Id = z.uuid();
const Timestamp = z.iso.datetime();
/** Prices and bids are whole currency units. */
export const Money = z.number({ error: 'Enter a whole number' }).int('Use a whole number').min(1, 'At least 1').max(1_000_000_000);

// --- Accounts ---------------------------------------------------------------------------------

export const SignUpInput = z.object({
  name: Name,
  email: Email,
  password: Password,
  organizationName: z.string().trim().min(1, 'Required').max(120),
});
export type SignUpInput = z.infer<typeof SignUpInput>;

export const SignInInput = z.object({ email: Email, password: z.string().min(1, 'Required') });
export type SignInInput = z.infer<typeof SignInInput>;

export const Me = z.object({
  user: z.object({ id: Id, name: z.string(), email: z.string() }),
  organization: z.object({ id: Id, name: z.string() }),
  role: Role,
});
export type Me = z.infer<typeof Me>;

// --- Members ----------------------------------------------------------------------------------

export const Member = z.object({ id: Id, name: z.string(), email: z.string(), role: Role, passwordSet: z.boolean() });
export type Member = z.infer<typeof Member>;

export const MemberList = z.object({ items: z.array(Member) });
export type MemberList = z.infer<typeof MemberList>;

export const AddMemberInput = z.object({ name: Name, email: Email, role: MemberRole });
export type AddMemberInput = z.infer<typeof AddMemberInput>;

/** What a "set password" link shows before it is used. */
export const PasswordLinkLookup = z.discriminatedUnion('status', [
  z.object({ status: z.literal('valid'), email: z.string(), organizationName: z.string() }),
  z.object({ status: z.literal('expired') }),
]);
export type PasswordLinkLookup = z.infer<typeof PasswordLinkLookup>;

export const SetPasswordInput = z.object({ password: Password });
export type SetPasswordInput = z.infer<typeof SetPasswordInput>;

// --- Auctions and bids ------------------------------------------------------------------------

export const AuctionStatus = z.enum(['draft', 'published', 'live', 'closed']);
export type AuctionStatus = z.infer<typeof AuctionStatus>;

export const statusLabels: Record<AuctionStatus, string> = { draft: 'Draft', published: 'Published', live: 'Live', closed: 'Closed' };

export const AuctionInput = z.object({
  title: Name,
  description: z.string().trim().max(2000),
  startingPrice: Money,
  bidIncrement: Money,
  endsAt: z.iso.datetime({ error: 'Enter a date and time' }),
});
export type AuctionInput = z.infer<typeof AuctionInput>;

export const AuctionQuery = z.object({ status: AuctionStatus.optional() });
export type AuctionQuery = z.infer<typeof AuctionQuery>;

export const AuctionSummary = z.object({
  id: Id,
  title: z.string(),
  status: AuctionStatus,
  startingPrice: z.number().int(),
  bidIncrement: z.number().int(),
  endsAt: Timestamp,
  highestBid: z.number().int().nullable(),
});
export type AuctionSummary = z.infer<typeof AuctionSummary>;

export const Bid = z.object({ id: Id, amount: z.number().int(), bidderName: z.string(), placedAt: Timestamp });
export type Bid = z.infer<typeof Bid>;

export const AuctionDetail = AuctionSummary.extend({
  description: z.string(),
  /** Smallest amount the next bid may have. */
  minimumBid: z.number().int(),
  bids: z.array(Bid),
  winnerName: z.string().nullable(),
  closedAutomatically: z.boolean(),
});
export type AuctionDetail = z.infer<typeof AuctionDetail>;

export const AuctionList = z.object({ items: z.array(AuctionSummary) });
export type AuctionList = z.infer<typeof AuctionList>;

export const BidInput = z.object({ amount: Money });
export type BidInput = z.infer<typeof BidInput>;
