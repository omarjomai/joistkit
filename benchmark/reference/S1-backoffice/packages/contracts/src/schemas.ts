// Zod schemas shared by the server (validation, OpenAPI) and the web forms.
import { z } from 'zod';

export const Role = z.enum(['owner', 'coordinator', 'viewer']);
export type Role = z.infer<typeof Role>;

export const InvitableRole = z.enum(['coordinator', 'viewer']);
export type InvitableRole = z.infer<typeof InvitableRole>;

export const roleLabels: Record<Role, string> = { owner: 'Owner', coordinator: 'Coordinator', viewer: 'Viewer' };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// `abort` stops at a too-long value, so the pattern never runs on long input (it is slow on some).
export const Email = z.string().trim().toLowerCase().max(254, { abort: true }).regex(EMAIL_PATTERN, 'Enter a valid email address');
const Name = z.string().trim().min(1, 'Required').max(120);
const Password = z.string().min(8, 'Use at least 8 characters').max(200);
const Id = z.uuid();
const Timestamp = z.iso.datetime();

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

// --- Volunteers -------------------------------------------------------------------------------

export const VolunteerStatus = z.enum(['active', 'inactive']);
export type VolunteerStatus = z.infer<typeof VolunteerStatus>;

export const VolunteerInput = z.object({
  fullName: Name,
  email: z.union([z.literal(''), Email]),
  phone: z.string().trim().max(40),
  skills: z.string().trim().max(500),
  status: VolunteerStatus,
});
export type VolunteerInput = z.infer<typeof VolunteerInput>;

export const Volunteer = z.object({
  id: Id,
  fullName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  skills: z.string().nullable(),
  status: VolunteerStatus,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Volunteer = z.infer<typeof Volunteer>;

export const VolunteerQuery = z.object({ search: z.string().trim().max(120).optional() });
export const VolunteerList = z.object({ items: z.array(Volunteer) });
export type VolunteerList = z.infer<typeof VolunteerList>;

// --- Members and invitations ------------------------------------------------------------------

export const Member = z.object({ id: Id, name: z.string(), email: z.string(), role: Role });
export type Member = z.infer<typeof Member>;

export const Invitation = z.object({ id: Id, email: z.string(), role: InvitableRole, createdAt: Timestamp, expiresAt: Timestamp });
export type Invitation = z.infer<typeof Invitation>;

export const MembersOverview = z.object({ members: z.array(Member), invitations: z.array(Invitation) });
export type MembersOverview = z.infer<typeof MembersOverview>;

export const InviteInput = z.object({ email: Email, role: InvitableRole });
export type InviteInput = z.infer<typeof InviteInput>;

/** What an invitation link shows before it is accepted. */
export const InvitationLookup = z.discriminatedUnion('status', [
  z.object({ status: z.literal('valid'), organizationName: z.string(), email: z.string(), role: InvitableRole }),
  z.object({ status: z.literal('expired') }),
]);
export type InvitationLookup = z.infer<typeof InvitationLookup>;

export const AcceptInvitationInput = z.object({ name: Name, password: Password });
export type AcceptInvitationInput = z.infer<typeof AcceptInvitationInput>;

// --- Activity log (who changed what) ----------------------------------------------------------

export const LogAction = z.enum(['created', 'updated', 'deleted']);
export type LogAction = z.infer<typeof LogAction>;

export const FieldChange = z.object({ field: z.string(), from: z.string().nullable(), to: z.string().nullable() });
export type FieldChange = z.infer<typeof FieldChange>;

export const LogEntry = z.object({
  id: Id,
  action: LogAction,
  volunteerName: z.string(),
  actorName: z.string(),
  at: Timestamp,
  changes: z.array(FieldChange),
});
export type LogEntry = z.infer<typeof LogEntry>;

export const ActivityLog = z.object({ items: z.array(LogEntry) });
export type ActivityLog = z.infer<typeof ActivityLog>;

// --- Activities (events volunteers take part in) ----------------------------------------------

export const ActivityInput = z.object({
  title: Name,
  date: z.iso.date('Use the date format YYYY-MM-DD'),
  location: z.string().trim().min(1, 'Required').max(200),
  capacity: z.number().int('Use a whole number').min(1, 'At least 1').max(1000),
});
export type ActivityInput = z.infer<typeof ActivityInput>;

export const ActivitySummary = z.object({
  id: Id,
  title: z.string(),
  date: z.string(),
  location: z.string(),
  capacity: z.number().int(),
  assignedCount: z.number().int(),
  full: z.boolean(),
});
export type ActivitySummary = z.infer<typeof ActivitySummary>;

export const VolunteerRef = z.object({ id: Id, fullName: z.string() });
export type VolunteerRef = z.infer<typeof VolunteerRef>;

export const ActivityDetail = ActivitySummary.extend({
  assigned: z.array(VolunteerRef),
  /** Active volunteers not yet assigned; empty when the activity is full. */
  assignable: z.array(VolunteerRef),
});
export type ActivityDetail = z.infer<typeof ActivityDetail>;

export const ActivityList = z.object({ items: z.array(ActivitySummary) });
export type ActivityList = z.infer<typeof ActivityList>;

export const AssignInput = z.object({ volunteerId: Id });
export type AssignInput = z.infer<typeof AssignInput>;

export const IdParam = z.object({ id: Id });
