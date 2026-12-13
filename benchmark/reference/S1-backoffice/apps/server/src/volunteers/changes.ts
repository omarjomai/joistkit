// What changed on a volunteer, in the words the activity log shows.
import type { FieldChange, VolunteerStatus } from '@app/contracts';

export interface VolunteerFields {
  fullName: string;
  email: string | null;
  phone: string | null;
  skills: string | null;
  status: VolunteerStatus;
}

const LABELS: Record<keyof VolunteerFields, string> = {
  fullName: 'Full name',
  email: 'Email',
  phone: 'Phone',
  skills: 'Skills',
  status: 'Status',
};

const STATUS_LABELS: Record<VolunteerStatus, string> = { active: 'Active', inactive: 'Inactive' };

function display(field: keyof VolunteerFields, value: string | null): string | null {
  if (value === null || value === '') return null;
  return field === 'status' ? STATUS_LABELS[value as VolunteerStatus] : value;
}

/** Fields that differ between two states; `before` is null on creation, `after` null on deletion. */
export function volunteerChanges(before: VolunteerFields | null, after: VolunteerFields | null): FieldChange[] {
  const changes: FieldChange[] = [];
  for (const field of Object.keys(LABELS) as (keyof VolunteerFields)[]) {
    const from = before ? display(field, before[field]) : null;
    const to = after ? display(field, after[field]) : null;
    if (from !== to) changes.push({ field: LABELS[field], from, to });
  }
  return changes;
}
