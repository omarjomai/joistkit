// Spec 006 T010 (contracts/package-changes.md item 3): unique constraints over several columns.
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { getTableConfig, text, uuid } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { defineEntity } from '../../src/entity.js';

const membership = defineEntity({
  module: 'members-roles',
  name: 'membership',
  tenant: true,
  columns: { userId: uuid('user_id').notNull(), role: text('role').notNull() },
  unique: [['organizationId', 'userId']],
});
const invitation = defineEntity({
  module: 'invitations',
  name: 'invitation',
  tenant: true,
  columns: { email: text('email').notNull(), pending: text('pending'), code: text('code') },
  unique: [['organizationId', 'email', 'pending'], ['code', 'email']],
});

describe('defineEntity unique (item 3)', () => {
  it('turns each list into a named unique constraint over those columns, in order', () => {
    const cfg = getTableConfig(membership.table);
    expect(cfg.uniqueConstraints.map((u) => [u.getName(), u.columns.map((c) => c.name)])).toEqual([
      ['members_roles_membership_organization_id_user_id_unique', ['organization_id', 'user_id']],
    ]);
    expect(getTableConfig(invitation.table).uniqueConstraints.map((u) => u.getName())).toEqual([
      'invitations_invitation_organization_id_email_pending_unique',
      'invitations_invitation_code_email_unique',
    ]);
  });

  it('appears in the migration drizzle-kit generates', async () => {
    const sql = (await generateMigration(generateDrizzleJson({}), generateDrizzleJson({ t: membership.table }))).join('\n');
    expect(sql).toContain('CONSTRAINT "members_roles_membership_organization_id_user_id_unique" UNIQUE("organization_id","user_id")');
  });

  it('keeps the organization index, and an entity without the option has no constraint', () => {
    expect(getTableConfig(membership.table).indexes.map((i) => i.config.name)).toEqual(['members_roles_membership_organization_id_idx']);
    const plain = defineEntity({ module: 'm', name: 'plain', columns: { a: text('a') } });
    expect(getTableConfig(plain.table).uniqueConstraints).toEqual([]);
  });

  it('fails at definition on an unknown column name or an empty list', () => {
    expect(() => defineEntity({ module: 'm', name: 'bad', columns: { a: text('a') }, unique: [['a', 'nope' as 'a']] })).toThrow(
      /defineEntity m.bad: unique \[a, nope\]: "nope" is not a column of this entity/,
    );
    expect(() => defineEntity({ module: 'm', name: 'bad', columns: { a: text('a') }, unique: [[]] })).toThrow(/defineEntity m.bad: a unique list needs at least one column/);
    expect(() => defineEntity({ module: 'm', name: 'bad', columns: { a: text('a') }, unique: [['organizationId' as 'a']] })).toThrow(/"organizationId" is not a column/);
  });
});
