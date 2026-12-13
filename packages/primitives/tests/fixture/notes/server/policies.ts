import { can } from '../../../../src/policy.js';

export const createNotes = can('notes.create');
export const readNotes = can('notes.read');
export const archiveNotes = can('notes.archive');
