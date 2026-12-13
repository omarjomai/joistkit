// Case d (start-up case): an operation uses a permission its module does not list. The type system
// cannot see the module's list from the operation file, so assembly refuses it.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { assemble, defineApp } from '../../src/app.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { can } from '../../src/policy.js';

const purge = defineOperation({ name: 'purge', kind: 'command', input: z.object({}), output: z.void(), policy: can('notes.purge'), handler: () => {} });

describe('misuse case d: can() with a permission the module does not list', () => {
  it('fails app assembly naming the permission and the module', () => {
    const notes = defineModule({ id: 'notes', policies: [can('notes.create')], operations: [purge] });
    expect(() => assemble(defineApp({ name: 'd', modules: [notes] }))).toThrow('policy notes.purge is not listed in module notes');
  });
  it('fails when a module lists another module\'s permission', () => {
    const tasks = defineModule({ id: 'tasks', policies: [can('notes.purge')] });
    expect(() => assemble(defineApp({ name: 'd2', modules: [tasks] }))).toThrow('module tasks: policy notes.purge must be named tasks.<action>');
  });
  it('passes once the module lists it', () => {
    const notes = defineModule({ id: 'notes', policies: [can('notes.purge')], operations: [purge] });
    expect(() => assemble(defineApp({ name: 'd3', modules: [notes] }))).not.toThrow();
  });
});
