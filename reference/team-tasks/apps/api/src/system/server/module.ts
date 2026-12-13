// The shell's own module: the health check. Add your modules next to it and list them in app.ts.
import { defineModule } from '@joistkit/primitives';
import { health } from './operations/health.js';

export const system = defineModule({ id: 'system', operations: [health] });
