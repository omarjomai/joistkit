// The fixture app root (FR-021): the "notes" module only. Importing it has no side effects.
import { defineApp } from '../../src/app.js';
import { notes } from './notes/server/module.ts';

export default defineApp({ name: 'notes-fixture', modules: [notes.configure({ maxPageSize: 100 })] });
