// Which role may do what. The server enforces it; the web app uses it to hide actions.
import type { Role } from './schemas.js';

const everyone = ['owner', 'auctioneer', 'bidder'] as const;
const staff = ['owner', 'auctioneer'] as const;

export const permissions = {
  'auctions.read': everyone,
  /** Create auctions and move them through their states. Bidders never see drafts. */
  'auctions.manage': staff,
  'bids.place': ['bidder'],
  'members.manage': ['owner'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;

export function can(role: Role, permission: Permission): boolean {
  return (permissions[permission] as readonly Role[]).includes(role);
}
