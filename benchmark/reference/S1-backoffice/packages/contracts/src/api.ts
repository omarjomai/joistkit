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
  signUp: { method: 'post', path: '/api/auth/signup', summary: 'Create an association and its owner', body: s.SignUpInput, response: s.Me, public: true },
  signIn: { method: 'post', path: '/api/auth/signin', summary: 'Sign in', body: s.SignInInput, response: s.Me, public: true },
  signOut: { method: 'post', path: '/api/auth/signout', summary: 'Sign out', public: true },
  me: { method: 'get', path: '/api/auth/me', summary: 'Current user, association and role', response: s.Me },

  listVolunteers: { method: 'get', path: '/api/volunteers', summary: 'List volunteers', query: s.VolunteerQuery, response: s.VolunteerList, permission: 'volunteers.read' },
  createVolunteer: { method: 'post', path: '/api/volunteers', summary: 'Add a volunteer', body: s.VolunteerInput, response: s.Volunteer, permission: 'volunteers.write' },
  getVolunteer: { method: 'get', path: '/api/volunteers/{id}', summary: 'Get a volunteer', response: s.Volunteer, permission: 'volunteers.read' },
  updateVolunteer: { method: 'patch', path: '/api/volunteers/{id}', summary: 'Edit a volunteer', body: s.VolunteerInput, response: s.Volunteer, permission: 'volunteers.write' },
  deleteVolunteer: { method: 'delete', path: '/api/volunteers/{id}', summary: 'Delete a volunteer', permission: 'volunteers.delete' },

  members: { method: 'get', path: '/api/members', summary: 'Members and pending invitations', response: s.MembersOverview, permission: 'members.read' },
  invite: { method: 'post', path: '/api/invitations', summary: 'Invite a member by email', body: s.InviteInput, response: s.Invitation, permission: 'members.invite' },
  revokeInvitation: { method: 'delete', path: '/api/invitations/{id}', summary: 'Revoke a pending invitation', permission: 'members.invite' },
  lookupInvitation: { method: 'get', path: '/api/invitations/by-token/{token}', summary: 'What an invitation link shows', response: s.InvitationLookup, public: true },
  acceptInvitation: { method: 'post', path: '/api/invitations/by-token/{token}/accept', summary: 'Accept an invitation', body: s.AcceptInvitationInput, response: s.Me, public: true },

  activityLog: { method: 'get', path: '/api/activity-log', summary: 'Who changed which volunteer, newest first', response: s.ActivityLog, permission: 'activityLog.read' },

  listActivities: { method: 'get', path: '/api/activities', summary: 'List activities', response: s.ActivityList, permission: 'activities.read' },
  createActivity: { method: 'post', path: '/api/activities', summary: 'Add an activity', body: s.ActivityInput, response: s.ActivityDetail, permission: 'activities.write' },
  getActivity: { method: 'get', path: '/api/activities/{id}', summary: 'Get an activity with its volunteers', response: s.ActivityDetail, permission: 'activities.read' },
  updateActivity: { method: 'patch', path: '/api/activities/{id}', summary: 'Edit an activity', body: s.ActivityInput, response: s.ActivityDetail, permission: 'activities.write' },
  deleteActivity: { method: 'delete', path: '/api/activities/{id}', summary: 'Delete an activity', permission: 'activities.write' },
  assignVolunteer: { method: 'post', path: '/api/activities/{id}/volunteers', summary: 'Assign a volunteer', body: s.AssignInput, response: s.ActivityDetail, permission: 'activities.write' },
  unassignVolunteer: { method: 'delete', path: '/api/activities/{id}/volunteers/{volunteerId}', summary: 'Remove an assigned volunteer', permission: 'activities.write' },
} as const satisfies Record<string, Operation>;

export type OperationId = keyof typeof api;
