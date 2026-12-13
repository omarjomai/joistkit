// Module invitations (spec 006): invite people by email, send and resend, list, view and revoke;
// preview and accept by the link's secret. Every command is audited (FR-017).
import { defineModule } from '@joistkit/primitives';
import { accepted, created } from './events.js';
import { send } from './jobs/send.js';
import { accept } from './operations/accept.js';
import { create } from './operations/create.js';
import { get } from './operations/get.js';
import { list } from './operations/list.js';
import { preview } from './operations/preview.js';
import { revoke } from './operations/revoke.js';
import { manage } from './policies.js';
import { invitations as invitationTable } from './schema.js';

export const invitations = defineModule({
  id: 'invitations',
  policies: [manage],
  entities: [invitationTable],
  operations: [create, list, get, revoke, preview, accept],
  events: [created, accepted],
  jobs: [send],
  auditCommands: true,
});
