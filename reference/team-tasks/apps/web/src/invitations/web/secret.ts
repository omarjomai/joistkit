// The secret of an accept link (spec 006 research R10): the accept action's input reads it from the
// page's own path, because a 004b action gets only the record, and the record holds no secret.

/** The secret in `/invitations/accept/<secret>` (default: the current page), or '' when there is none. */
export function secretFromPath(pathname: string = window.location.pathname): string {
  const match = /^\/invitations\/accept\/([^/?#]+)/.exec(pathname);
  if (match === null) return '';
  try {
    return decodeURIComponent(match[1] as string);
  } catch {
    return '';
  }
}
