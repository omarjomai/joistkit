// Module auth (spec 006): people, passwords and sessions. Every command is audited (FR-017).
import { defineModule } from '@joistkit/primitives';
import { signedUp } from './events.js';
import { me } from './operations/me.js';
import { signIn } from './operations/sign-in.js';
import { signOut } from './operations/sign-out.js';
import { signUp } from './operations/sign-up.js';
import { switchOrganization } from './operations/switch-organization.js';
import { failedSignIns, sessions, users } from './schema.js';

export const auth = defineModule({
  id: 'auth',
  entities: [users, sessions, failedSignIns],
  operations: [signUp, signIn, signOut, me, switchOrganization],
  events: [signedUp],
  auditCommands: true,
});
