// Case i, correct.
import { defineApp } from '../../src/app.js';
import { defineModule } from '../../src/module.js';

const notes = defineModule({ id: 'notes' });
const billing = defineModule({ id: 'billing' });

export default defineApp({ name: 'once', modules: [notes, billing] });
