// Case i (type level): the same module listed twice in the app root.
import { defineApp } from '../../src/app.js';
import { defineModule } from '../../src/module.js';

const notes = defineModule({ id: 'notes' });
const billing = defineModule({ id: 'billing' });

export default defineApp({
  name: 'twice',
  // expect-error TS2322: 'duplicate module id': "notes"
  modules: [notes, billing, notes],
});
