import { describe, expect, it } from 'vitest';
import { api } from './api.js';
import { openApiDocument } from './openapi.js';
import { can } from './permissions.js';
import { ActivityInput, SignUpInput, VolunteerInput } from './schemas.js';

describe('permissions', () => {
  it('lets owners and coordinators edit volunteers, and only owners invite or read the activity log', () => {
    expect(can('coordinator', 'volunteers.write')).toBe(true);
    expect(can('viewer', 'volunteers.write')).toBe(false);
    expect(can('viewer', 'volunteers.read')).toBe(true);
    expect(can('coordinator', 'members.invite')).toBe(false);
    expect(can('coordinator', 'activityLog.read')).toBe(false);
    expect(can('owner', 'activityLog.read')).toBe(true);
  });
});

describe('schemas', () => {
  it('normalizes emails and requires an 8-character password on sign-up', () => {
    const ok = SignUpInput.parse({ name: ' Sara ', email: ' Sara@Example.ORG ', password: 'long-enough', organizationName: 'Food bank' });
    expect(ok).toMatchObject({ name: 'Sara', email: 'sara@example.org' });
    expect(SignUpInput.safeParse({ name: 'S', email: 's@e.org', password: 'short', organizationName: 'X' }).success).toBe(false);
  });

  it('accepts a volunteer without email, phone or skills', () => {
    expect(VolunteerInput.safeParse({ fullName: 'Ali', email: '', phone: '', skills: '', status: 'active' }).success).toBe(true);
    expect(VolunteerInput.safeParse({ fullName: '', email: '', phone: '', skills: '', status: 'active' }).success).toBe(false);
  });

  it('requires a real date and a positive whole capacity for activities', () => {
    expect(ActivityInput.safeParse({ title: 'Food drive', date: '2026-11-02', location: 'Hall', capacity: 5 }).success).toBe(true);
    expect(ActivityInput.safeParse({ title: 'Food drive', date: '02/11/2026', location: 'Hall', capacity: 5 }).success).toBe(false);
    expect(ActivityInput.safeParse({ title: 'Food drive', date: '2026-11-02', location: 'Hall', capacity: 0 }).success).toBe(false);
  });
});

describe('OpenAPI document', () => {
  it('describes every operation once, with the right success status', () => {
    const doc = openApiDocument() as { paths: Record<string, Record<string, { operationId: string; responses: Record<string, unknown> }>> };
    const ids = Object.values(doc.paths).flatMap((methods) => Object.values(methods).map((m) => m.operationId));
    expect(ids.sort()).toEqual(Object.keys(api).sort());
    expect(Object.keys(doc.paths['/api/volunteers']!.post!.responses)).toContain('201');
    expect(Object.keys(doc.paths['/api/volunteers/{id}']!.delete!.responses)).toContain('204');
  });
});
