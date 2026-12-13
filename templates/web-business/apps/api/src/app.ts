// The app root (spec 004): every module of the app, with its configuration. Importing it has no
// side effects, because `pnpm gen:api` loads the built copy (dist/app.js) to generate the API
// description and the web client.
import { defineApp } from '@joistkit/primitives';
import { system } from './system/server/module.js';

export default defineApp({ name: 'app', modules: [system] });
