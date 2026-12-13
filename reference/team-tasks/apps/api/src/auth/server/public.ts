// What other modules may use from module auth (spec 006 research R6; rule 1).
export { signedUp } from './events.js';
export { emailField, languageField } from './fields.js';
export { userIdByEmail, usersByIds, type Person } from './people.js';
export { users } from './schema.js';
export { findSession, setSessionOrganization, type FoundSession } from './session.js';
