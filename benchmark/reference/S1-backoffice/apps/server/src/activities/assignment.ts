// When a volunteer may be assigned to an activity.
import type { VolunteerStatus } from '@app/contracts';

export interface AssignmentCheck {
  capacity: number;
  assignedCount: number;
  volunteerStatus: VolunteerStatus;
  alreadyAssigned: boolean;
}

/** Null when the assignment is allowed, otherwise the reason shown to the user. */
export function assignmentProblem(c: AssignmentCheck): string | null {
  if (c.alreadyAssigned) return 'This volunteer is already assigned';
  if (c.volunteerStatus !== 'active') return 'Inactive volunteers cannot be assigned';
  if (c.assignedCount >= c.capacity) return 'This activity is full';
  return null;
}

export const isFull = (capacity: number, assignedCount: number): boolean => assignedCount >= capacity;
