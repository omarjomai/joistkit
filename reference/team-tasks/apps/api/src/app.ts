// The app root (spec 004): every module of the app, with its configuration. Importing it has no
// side effects, because `pnpm gen:api` loads the built copy (dist/app.js) to generate the API
// description and the web client.
import { defineApp } from '@joistkit/primitives';
import { auth } from './auth/server/module.js';
import { invitations } from './invitations/server/module.js';
import { membersRoles } from './members-roles/server/module.js';
import { notificationsEmail } from './notifications-email/server/module.js';
import { organizations } from './organizations/server/module.js';
import { system } from './system/server/module.js';

export default defineApp({ name: 'app', modules: [system, auth, organizations, notificationsEmail, invitations, membersRoles] });
