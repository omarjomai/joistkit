import { createApiClient } from './generated/api.js';

/** The generated client for this page's origin: the pages and the header reach the API only through it. */
export const api = createApiClient(window.location.origin);
