// Module organizations (spec 006): the organization (the tenant), created at sign-up.
import { defineModule } from '@joistkit/primitives';
import { created, onSignedUp } from './events.js';
import { get } from './operations/get.js';
import { organizations as organizationTable } from './schema.js';

export const organizations = defineModule({
  id: 'organizations',
  entities: [organizationTable],
  operations: [get],
  events: [created],
  handlers: [onSignedUp],
  auditCommands: true,
});
