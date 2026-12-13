// Every HTTP operation of the app. The OpenAPI document (and from it the web client) is generated
// from this list; the server validates with the same schemas.
import type { z } from 'zod';
import type { Permission } from './permissions.js';
import * as s from './schemas.js';

export interface Operation {
  method: 'get' | 'post' | 'patch' | 'delete';
  /** OpenAPI path; `{id}`-style parameters. */
  path: string;
  summary: string;
  query?: z.ZodObject;
  body?: z.ZodType;
  /** Omitted for 204 No Content. */
  response?: z.ZodType;
  /** No session required. */
  public?: boolean;
  permission?: Permission;
}

export const api = {
  signUp: { method: 'post', path: '/api/auth/signup', summary: 'Create an auction house and its owner', body: s.SignUpInput, response: s.Me, public: true },
  signIn: { method: 'post', path: '/api/auth/signin', summary: 'Sign in', body: s.SignInInput, response: s.Me, public: true },
  signOut: { method: 'post', path: '/api/auth/signout', summary: 'Sign out', public: true },
  me: { method: 'get', path: '/api/auth/me', summary: 'Current user, auction house and role', response: s.Me },

  listMembers: { method: 'get', path: '/api/members', summary: 'Members of the auction house', response: s.MemberList, permission: 'members.manage' },
  addMember: { method: 'post', path: '/api/members', summary: 'Add a member; they set their password from an email', body: s.AddMemberInput, response: s.Member, permission: 'members.manage' },
  lookupPasswordLink: { method: 'get', path: '/api/password-links/{token}', summary: 'What a set-password link shows', response: s.PasswordLinkLookup, public: true },
  setPassword: { method: 'post', path: '/api/password-links/{token}', summary: 'Set a password from an emailed link', body: s.SetPasswordInput, public: true },

  listAuctions: { method: 'get', path: '/api/auctions', summary: 'List auctions', query: s.AuctionQuery, response: s.AuctionList, permission: 'auctions.read' },
  createAuction: { method: 'post', path: '/api/auctions', summary: 'Create a draft auction', body: s.AuctionInput, response: s.AuctionDetail, permission: 'auctions.manage' },
  getAuction: { method: 'get', path: '/api/auctions/{id}', summary: 'Get an auction with its bids', response: s.AuctionDetail, permission: 'auctions.read' },
  publishAuction: { method: 'post', path: '/api/auctions/{id}/publish', summary: 'Draft → Published', response: s.AuctionDetail, permission: 'auctions.manage' },
  startAuction: { method: 'post', path: '/api/auctions/{id}/start', summary: 'Published → Live', response: s.AuctionDetail, permission: 'auctions.manage' },
  closeAuction: { method: 'post', path: '/api/auctions/{id}/close', summary: 'Live → Closed', response: s.AuctionDetail, permission: 'auctions.manage' },
  placeBid: { method: 'post', path: '/api/auctions/{id}/bids', summary: 'Place a bid on a live auction', body: s.BidInput, response: s.AuctionDetail, permission: 'bids.place' },
} as const satisfies Record<string, Operation>;

export type OperationId = keyof typeof api;
