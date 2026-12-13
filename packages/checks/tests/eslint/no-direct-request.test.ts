// arch/no-direct-request (rule 5 b, FR-009 b): web source reaches the server only through the
// generated client. Cases: the prototype matrix, groups "r5b-web" and "imports".
import { describe, expect, it } from 'vitest';
import { createEslint, eachCase, errors, messages, type Case } from './harness.ts';

const RULE = 'arch/no-direct-request';
const at = (...lines: number[]) => lines.map((line) => `${RULE}@${line}`);
const MOD = 'apps/web/src/notes/web/load.ts';
const FETCH = `export const a = () => fetch('/api/x');`;

const invalid: Case[] = [
  ['a fetch call', MOD, FETCH, at(1)],
  ['fetch on window, globalThis and self, and by a string key', MOD, `export const a = () => window.fetch('/api/x');\nexport const b = () => globalThis.fetch('/x');\nexport const c = () => self.fetch('/x');\nexport const d = () => window['fetch']('/x');`, at(1, 2, 3, 4)],
  ['XMLHttpRequest', MOD, `export const x = new XMLHttpRequest();`, at(1)],
  ['WebSocket and EventSource', MOD, `export const s = new WebSocket('ws://x');\nexport const e = new EventSource('/x');`, at(1, 2)],
  ['navigator.sendBeacon', MOD, `export const b = () => navigator.sendBeacon('/x', '1');`, at(1)],
  ['imports of request libraries', MOD, `import axios from 'axios';\nimport ky from 'ky';\nexport { axios, ky };`, at(1, 2)],
  ['a type-only import of a request library', MOD, `import type { AxiosInstance } from 'axios';\nexport type A = AxiosInstance;`, at(1)],
  ['a dynamic import of a request library', MOD, `export const x = async () => (await import('axios')).default;`, at(1)],
  ['a require of a request library', 'apps/web/src/notes/web/load.cts', `const s = require('superagent');\nexport = s;`, at(1)],
  ['re-exports of request libraries', MOD, `export { default } from 'axios';\nexport * from 'ky';`, at(1, 2)],
  ['a second client built by hand (seed r5b-http-client)', 'apps/web/src/second-client.ts', `import createClient from 'openapi-fetch';\nexport const second = createClient({ baseUrl: '' });`, at(1)],
  ['fetch destructured from window', MOD, `const { fetch: f } = window;\nexport const g = f;`, at(1)],
  ['fetch behind another name', MOD, `const f = fetch;\nexport const g = () => f('/x');`, at(1)],
  ['typeof fetch', MOD, `export type F = typeof fetch;`, at(1)],
  ['a socket client', MOD, `import { io } from 'socket.io-client';\nexport const s = io();`, at(1)],
  ['a request library in a web module, reported once', 'apps/web/src/notes/web/components/list.tsx', `import axios from 'axios';\nexport const a = axios;`, at(1)],
  ['the composition files are covered too', 'apps/web/src/main.tsx', FETCH, at(1)],
  ['a test file beside source is not exempt (D17)', 'apps/web/src/notes/web/x.test.tsx', FETCH, at(1)],
  ['a .js file', 'apps/web/src/notes/web/load.js', FETCH, at(1)],
  ['a .mts file', 'apps/web/src/notes/web/load.mts', FETCH, at(1)],
  ['a .jsx file', 'apps/web/src/notes/web/load.jsx', `export const A = () => <a onClick={() => fetch('/api/x')} />;`, at(1)],
  ['seed r5b-direct-request', 'apps/web/src/notes/web/load-notes.ts', `// SEED rule 5 (b): a direct request call in web code\nexport const loadNotes = () => fetch('/api/notes/list-notes').then((r) => r.json());\n`, at(2)],
];

const valid: Case[] = [
  ['a parameter named fetch', MOD, `export function g(fetch: () => void) {\n  fetch();\n}`, []],
  ['residual gap: a request library that is not on the list', MOD, `import wretch from 'some-unknown-http-lib';\nexport const s = wretch;`, []],
  ['residual gap: navigation and markup that reach the server', MOD, `export const go = () => { window.location.href = '/api/export'; };\nexport const A = '<img src="/api/x">';`, []],
  ['the generated client itself', 'apps/web/src/generated/api.ts', `import createClient from 'openapi-fetch';\nexport const c = createClient({ fetch: (r: Request) => globalThis.fetch(r) });`, []],
  ['a test in the web test folder', 'apps/web/test/x.test.tsx', FETCH, []],
  ["a test in a module's tests folder", 'apps/web/src/notes/tests/unit/x.test.ts', FETCH, []],
  ['a test in the API test folder', 'apps/api/test/health.test.ts', `export const a = () => fetch('http://127.0.0.1/api/health');`, []],
  ['an end-to-end test', 'e2e/x.spec.ts', FETCH, []],
  ['the composition files use the generated client', 'apps/web/src/main.tsx', `import { createApiClient } from './generated/api.js';\nexport const x = createApiClient(window.location.origin).GET('/api/health');`, []],
  ['a type-only import from the generated client in a web module (FR-010)', 'apps/web/src/notes/web/components/list.tsx', `import type { paths } from '../../../generated/api.js';\nexport type P = paths;`, []],
  ['@tanstack/react-query in a web module (D19)', 'apps/web/src/notes/web/components/list.tsx', `import { useQuery } from '@tanstack/react-query';\nexport const useNotes = () => useQuery({ queryKey: ['notes'], queryFn: () => [] });`, []],
];

describe('arch/no-direct-request (rule 5 b)', () => {
  describe('fails', () => eachCase(invalid));
  describe('passes', () => eachCase(valid));

  it('names the call or the library, and starts with the rule', async () => {
    expect(await messages(MOD, `import ky from 'ky';\n${FETCH}`)).toEqual([
      "rule 5: request library 'ky'; web code reaches the server only through the generated client (createApiClient in generated/api.ts).",
      'rule 5: direct request call (fetch); web code reaches the server only through the generated client (createApiClient in generated/api.ts).',
    ]);
  });

  it('still reports a request global that the app declares as a known global', async () => {
    const eslint = createEslint({ after: [{ languageOptions: { globals: { fetch: 'readonly', window: 'readonly' } } }] });
    expect(await errors(MOD, `${FETCH}\nexport const b = () => window.fetch('/x');`, eslint)).toEqual(at(1, 2));
  });

  it('takes more request libraries from the "clients" option', async () => {
    const eslint = createEslint({ after: [{ files: ['apps/web/src/**/*.ts'], rules: { [RULE]: ['error', { clients: ['some-unknown-http-lib'] }] } }] });
    expect(await errors(MOD, `import wretch from 'some-unknown-http-lib/sub';\nimport axios from 'axios';\nexport const s = [wretch, axios];`, eslint)).toEqual(at(1, 2));
  });
});
