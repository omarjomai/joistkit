// Shared acceptance helpers (tasks/_support/) that need no browser.
import type { Page } from '@playwright/test';
import { describe, expect, it, vi } from 'vitest';
import { acceptDialogs } from '../../tasks/_support/app.ts';

type Dialog = { accept: () => Promise<void> };

/** Enough of a Page for acceptDialogs: it records the dialog handlers registered on it. */
function fakePage(): { page: Page; handlers: ((dialog: Dialog) => void)[] } {
  const handlers: ((dialog: Dialog) => void)[] = [];
  const page = {
    on(event: string, handler: (dialog: Dialog) => void) {
      if (event === 'dialog') handlers.push(handler);
      return page;
    },
  };
  return { page: page as unknown as Page, handlers };
}

describe('acceptDialogs', () => {
  it('registers one dialog handler per page, however often the page signs in', () => {
    const a = fakePage();
    const b = fakePage();
    acceptDialogs(a.page); // newSession()
    acceptDialogs(a.page); // signIn() on the same page
    acceptDialogs(a.page); // signing in again
    acceptDialogs(b.page);
    expect(a.handlers).toHaveLength(1);
    expect(b.handlers).toHaveLength(1);
  });

  it('accepts each dialog exactly once', () => {
    const a = fakePage();
    acceptDialogs(a.page);
    acceptDialogs(a.page);
    const accept = vi.fn(async () => {});
    for (const handler of a.handlers) handler({ accept });
    expect(accept).toHaveBeenCalledTimes(1);
  });
});
