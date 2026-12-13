import { describe, expect, it } from 'vitest';
import { volunteerChanges, type VolunteerFields } from './changes.js';

const ali: VolunteerFields = { fullName: 'Ali Ben Salah', email: null, phone: '0555 12 34 56', skills: 'Driving', status: 'active' };

describe('volunteerChanges', () => {
  it('lists every filled field on creation', () => {
    expect(volunteerChanges(null, ali)).toEqual([
      { field: 'Full name', from: null, to: 'Ali Ben Salah' },
      { field: 'Phone', from: null, to: '0555 12 34 56' },
      { field: 'Skills', from: null, to: 'Driving' },
      { field: 'Status', from: null, to: 'Active' },
    ]);
  });

  it('lists only the fields an edit changed, with readable values', () => {
    expect(volunteerChanges(ali, { ...ali, phone: '0666 00 00 00', status: 'inactive' })).toEqual([
      { field: 'Phone', from: '0555 12 34 56', to: '0666 00 00 00' },
      { field: 'Status', from: 'Active', to: 'Inactive' },
    ]);
  });

  it('treats an empty value like no value', () => {
    expect(volunteerChanges(ali, { ...ali, email: '' })).toEqual([]);
  });
});
