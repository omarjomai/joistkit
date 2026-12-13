// Where sign-in returns to (spec 006 research R10, contracts/screens.md "Guard"): the `next` query
// parameter, accepted only when it is a path of this app. Anything else, such as `//evil.test`,
// `/\evil.test` (browsers read both as another site), a path with a control character, or an
// absolute URL, returns to `/`.

/** The `next` path of a query string (default: the current page's), or `/`. */
export function nextPath(search: string = window.location.search): string {
  const next = new URLSearchParams(search).get('next');
  // A control character (a tab, a newline) is dropped by the browser's URL parser, so `/\t/evil`
  // would become `//evil`: refused too.
  if (next === null || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\') || /[\u0000-\u001F\u007F]/.test(next)) return '/';
  return next;
}

/** The sign-in page that returns to `path` afterwards. */
export const signInPath = (path: string): string => `/sign-in?next=${encodeURIComponent(path)}`;

/** Whether a path is an invitation's accept page (sign-up from there asks no organization name). */
export const isAcceptPath = (path: string): boolean => /^\/invitations\/accept\/[^/?#]+/.test(path);
