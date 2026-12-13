// Every HTTP operation of the app. The OpenAPI document (and from it the web client) is generated
// from this list; the server validates with the same schemas.
import type { z } from 'zod';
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
  /** Answers 201 Created instead of 200. */
  creates?: boolean;
  /** No session required. */
  public?: boolean;
}

export const api = {
  signUp: { method: 'post', path: '/api/auth/signup', summary: 'Create an agency and its owner', body: s.SignUpInput, response: s.Me, creates: true, public: true },
  signIn: { method: 'post', path: '/api/auth/signin', summary: 'Sign in', body: s.SignInInput, response: s.Me, public: true },
  signOut: { method: 'post', path: '/api/auth/signout', summary: 'Sign out', public: true },
  me: { method: 'get', path: '/api/auth/me', summary: 'Current user and agency', response: s.Me },
  updatePreferences: { method: 'patch', path: '/api/auth/me', summary: 'Change the language of the current user', body: s.PreferencesInput, response: s.Me },

  listCandidates: { method: 'get', path: '/api/candidates', summary: 'List candidates, with search and filters', query: s.CandidateQuery, response: s.CandidateList },
  createCandidate: { method: 'post', path: '/api/candidates', summary: 'Add a candidate (Available)', body: s.CandidateInput, response: s.Candidate, creates: true },
  setCandidateStatuses: { method: 'post', path: '/api/candidates/bulk-status', summary: 'Mark several candidates as Available or Reserved; Hired ones are skipped', body: s.BulkStatusInput, response: s.BulkStatusResult },
  getCandidate: { method: 'get', path: '/api/candidates/{id}', summary: 'Get a candidate', response: s.Candidate },
  hireCandidate: { method: 'post', path: '/api/candidates/{id}/hire', summary: 'Mark a candidate as Hired', response: s.Candidate },
} as const satisfies Record<string, Operation>;

export type OperationId = keyof typeof api;

/** HTTP status of a successful call. */
export const successStatus = (op: Operation): 200 | 201 | 204 => (!op.response ? 204 : op.creates ? 201 : 200);
