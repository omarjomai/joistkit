// Case f: `on` for an unknown event, named by a string instead of an event definition.
import { on } from '../../src/event.js';

// expect-error TS2345: Argument of type 'string' is not assignable to parameter of type 'EventDefinition
export const onArchived = on('notes.archived', () => {});
