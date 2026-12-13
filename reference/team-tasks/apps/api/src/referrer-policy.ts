// `Referrer-Policy: same-origin` on the web app's pages and files (spec 006 research R8): no path
// of this app, such as an invitation link with its secret, is sent to another site as a referrer.
// A referrer policy acts on documents (what a page loads or opens), so the pages are what need it;
// the API's JSON answers open nothing. main.ts adds it before the web app's files.

/** A middleware that only sets the header; it never answers the request. */
export function referrerPolicy(_req: unknown, res: { setHeader(name: string, value: string): unknown }, next: () => void): void {
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
}
