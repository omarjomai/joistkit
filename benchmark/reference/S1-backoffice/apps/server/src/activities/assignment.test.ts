import { describe, expect, it } from 'vitest';
import { assignmentProblem, isFull } from './assignment.js';

const ok = { capacity: 2, assignedCount: 1, volunteerStatus: 'active' as const, alreadyAssigned: false };

describe('assignmentProblem', () => {
  it('allows an active volunteer while places remain', () => {
    expect(assignmentProblem(ok)).toBeNull();
  });

  it('refuses a full activity, an inactive volunteer and a second assignment', () => {
    expect(assignmentProblem({ ...ok, assignedCount: 2 })).toBe('This activity is full');
    expect(assignmentProblem({ ...ok, volunteerStatus: 'inactive' })).toBe('Inactive volunteers cannot be assigned');
    expect(assignmentProblem({ ...ok, alreadyAssigned: true })).toBe('This volunteer is already assigned');
  });

  it('marks an activity full when every place is taken', () => {
    expect(isFull(2, 2)).toBe(true);
    expect(isFull(2, 1)).toBe(false);
  });
});
