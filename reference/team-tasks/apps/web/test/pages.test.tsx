// Spec 006 T051 (FR-019, FR-020; 004b FR-008): every page of the app, checked against the API
// description. A form loads nothing, so loading and empty are not applicable on it; list and detail
// pages can show all four states; no-permission is not applicable exactly when every operation the
// page calls is public (a 403 can reach any page that calls another: the Origin check, a person who
// acts in no organization). And every form page shows the error state in both languages.
import type { PageDefinition } from '@joistkit/web-primitives';
import { cleanup, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { pages } from '../src/pages.js';
import { errorBody, renderPages } from './support/pages.js';

afterEach(cleanup);

type Operation = { security?: unknown[]; 'x-joist-policy'?: string };
// Tests run from the app root (vitest.config.ts).
const description = JSON.parse(readFileSync('apps/web/src/generated/openapi.json', 'utf8')) as { paths: Record<string, Record<string, Operation>> };
const isPublic = (path: string) => {
  const operation = Object.values(description.paths[path] ?? {})[0];
  if (operation === undefined) throw new Error(`no operation ${path} in the API description`);
  return Array.isArray(operation.security) && operation.security.length === 0;
};
const all: readonly PageDefinition[] = pages;

describe('every page agrees with the API description (004b FR-008)', () => {
  it('lists the ten pages of contracts/screens.md', () => {
    expect(all.map((p) => p.path).sort()).toEqual(
      ['/invitations', '/invitations/:id', '/invitations/accept/:id', '/invitations/new', '/members', '/members/:id', '/organizations/:id', '/sign-in', '/sign-up', '/sign-up/invited'].sort(),
    );
  });

  for (const page of all) {
    it(`${page.path}: its not-applicable states match what can occur`, () => {
      const na = Object.keys(page.notApplicable).sort();
      const loadsNothing = page.kind === 'form' ? ['empty', 'loading'] : [];
      const noPermission = page.operations.every(isPublic) ? ['no-permission'] : [];
      expect(na).toEqual([...loadsNothing, ...noPermission].sort());
      for (const reason of Object.values(page.notApplicable)) expect(reason).toMatch(/\w{3}/);
    });
  }
});

describe('every form page shows the error state when the server fails', () => {
  for (const page of all.filter((p) => p.kind === 'form')) {
    for (const language of ['en', 'ar'] as const) {
      it(`${page.path} (${language})`, async () => {
        renderPages([page], page.path, { language, routes: { [`POST ${page.operations[0]}`]: () => ({ status: 503, body: errorBody('unavailable', 'The database is unavailable') }) } });
        (document.querySelector('button[type="submit"]') as HTMLButtonElement).click();
        await waitFor(() => expect(screen.getByRole('status').getAttribute('data-state')).toBe('error'));
      });
    }
  }
});
