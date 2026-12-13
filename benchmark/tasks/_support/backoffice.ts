// Helpers for the association back-office tasks (T01, T04–T06, T08, T10). They rely only on the UI
// vocabulary of those task contracts, plus the one documented request replay of T08 AC2 below.
import { expect, type APIRequestContext, type Browser, type BrowserContext, type Locator, type Page, type Request } from '@playwright/test';
import { action, appLinkIn, choose, clickConfirmed, expectSaved, expectSignedIn, field, latestEmailTo, newSession, newUser, signIn, type User } from './app.ts';

export interface VolunteerData {
  fullName: string;
  email?: string;
  phone?: string;
  skills?: string;
  status?: 'Active' | 'Inactive';
}

export async function openVolunteers(page: Page): Promise<void> {
  await action(page, 'Volunteers').first().click();
  await expect(page.getByRole('heading', { name: 'Volunteers', exact: true })).toBeVisible();
}

/**
 * The volunteer number field ("Phone", "Mobile number" after T10) by its accessible name, so a
 * required marker hidden with aria-hidden ("Mobile number <span aria-hidden>*</span>") is not part of
 * the name, or by its label as field() finds it.
 */
export const numberField = (page: Page, label: string): Locator =>
  page.getByRole('textbox', { name: label, exact: true }).or(field(page, label)).first();

/** Fills the volunteer form. `phoneLabel` is "Mobile number" once T10 renames the "Phone" field. */
export async function fillVolunteer(page: Page, v: VolunteerData, phoneLabel = 'Phone'): Promise<void> {
  await field(page, 'Full name').fill(v.fullName);
  if (v.email !== undefined) await field(page, 'Email').fill(v.email);
  if (v.phone !== undefined) await numberField(page, phoneLabel).fill(v.phone);
  if (v.skills !== undefined) await field(page, 'Skills').fill(v.skills);
  if (v.status) await choose(page, 'Status', v.status);
}

/** Adds a volunteer from the list and returns the address of its detail page. */
export async function addVolunteer(page: Page, v: VolunteerData, phoneLabel = 'Phone'): Promise<string> {
  await openVolunteers(page);
  await action(page, 'Add volunteer').first().click();
  await fillVolunteer(page, v, phoneLabel);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expectSaved(page, v.fullName);
  await openVolunteer(page, v.fullName);
  return page.url();
}

/** From the volunteers list, opens the detail page of the volunteer with this name. */
export async function openVolunteer(page: Page, fullName: string): Promise<void> {
  await openVolunteers(page);
  const listUrl = page.url();
  await page.getByText(fullName, { exact: true }).first().click();
  await expect(page).not.toHaveURL(listUrl);
  await expect(page.getByText(fullName).first()).toBeVisible();
}

export interface Member {
  user: User;
  context: BrowserContext;
  page: Page;
}

/** The owner on `page` invites a new address with `role`; the invitee accepts in a new session. */
export async function inviteAndAccept(page: Page, browser: Browser, request: APIRequestContext, role: 'Coordinator' | 'Viewer'): Promise<Member> {
  const user = newUser(role.toLowerCase());
  await action(page, 'Members').first().click();
  await action(page, 'Invite member').first().click();
  await field(page, 'Email').fill(user.email);
  await choose(page, 'Role', role);
  await page.getByRole('button', { name: 'Send invitation', exact: true }).click();
  const mail = await latestEmailTo(request, user.email);
  const { context, page: invitee } = await newSession(browser);
  await invitee.goto(appLinkIn(`${mail.text}\n${mail.html}`));
  await acceptInvitation(invitee, user);
  return { user, context, page: invitee };
}

/**
 * On an open invitation link: sets the name and password (a "confirm password" field, if any, gets
 * the same password) and chooses "Accept invitation". The invitee ends signed in: at once, or by
 * signing in with the new password when the app asks for that after accepting.
 */
export async function acceptInvitation(invitee: Page, user: User): Promise<void> {
  await field(invitee, 'Name').fill(user.name);
  await field(invitee, 'Password').fill(user.password);
  for (const input of await invitee.locator('input[type="password"]').all()) {
    if ((await input.inputValue()) === '') await input.fill(user.password);
  }
  const accept = invitee.getByRole('button', { name: 'Accept invitation', exact: true });
  await accept.click();
  await expect(accept, 'the invitation is accepted').toBeHidden({ timeout: 10_000 });
  const signedIn = await action(invitee, 'Sign out')
    .filter({ visible: true })
    .first()
    .waitFor({ timeout: 5_000 })
    .then(() => true, () => false);
  if (!signedIn) await signIn(invitee, user);
  await expectSignedIn(invitee);
}

/*
 * Request replay for T08 AC2 ("a delete attempt made by a Coordinator outside the screens is
 * refused"), research R8. It is the only check that sends a request the screens do not offer.
 *
 * 1. `deleteVolunteerCapturing(owner, detailUrl)`: the Owner opens the volunteer's detail page and
 *    chooses "Delete", as a user does (an in-page confirmation with its own "Delete" is confirmed).
 *    The first write request (any method but GET, HEAD and OPTIONS) whose address or body carries
 *    the volunteer's id is captured: method, address, body and headers. Cookie and Authorization
 *    headers are dropped, so a replay carries only the replaying session's own credentials. The
 *    Owner's delete must succeed.
 * 2. `replayDelete(page, captured, otherDetailUrl)`: sends the same request again from `page`'s own
 *    browser context (`page.request` shares that context's session cookie), retargeted at ANOTHER
 *    volunteer (the captured one is already gone, so replaying it as is proves nothing), and
 *    returns the HTTP status. Redirects are not followed, so a redirect to a sign-in page is not
 *    read as a success.
 *
 * No route name is assumed. A volunteer's id is the last path segment of its detail page address;
 * it is swapped where it is a whole path segment or query value of the captured address, a whole
 * token of the body, and in the Referer. When no such write request follows "Delete" within 15 s,
 * the check fails with that message instead of passing.
 *
 * Positive control: the Owner's own replay on a third volunteer must succeed and delete it, which
 * proves that the replay deletes when the session is allowed to. A check asserts the effect too:
 * after a refused replay the volunteer still opens; after an accepted one it shows "Not found".
 * Limits: an app that binds a CSRF token to the session and expects it in a header would refuse
 * the Coordinator's replay for that reason, not for the role; the reference app has no such token.
 * An app that sends a version check (If-Match, or a version in the body) fails the Owner control
 * loudly; it cannot pass a wrong app.
 */

export interface CapturedRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: Buffer | null;
  /** The id of the volunteer the request was made for. */
  id: string;
}

const READS = new Set(['GET', 'HEAD', 'OPTIONS']);
const DROPPED_HEADERS = new Set(['cookie', 'authorization', 'host', 'content-length', 'connection', 'keep-alive', 'transfer-encoding']);

/** The id in a detail page address: its last path segment. */
function idOf(detailUrl: string): string {
  const id = new URL(detailUrl, 'http://app.invalid').pathname.split('/').filter(Boolean).at(-1);
  if (!id) throw new Error(`No id in the address ${detailUrl}`);
  return decodeSegment(id);
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function carriesId(address: string, id: string): boolean {
  const url = new URL(address);
  return url.pathname.split('/').some((s) => decodeSegment(s) === id) || [...url.searchParams.values()].includes(id);
}

/** The id as a whole token: not part of a longer word or id. */
const idToken = (id: string, flags = ''): RegExp => new RegExp(`(?<![\\w-])${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, flags);

/** The body (binary-safe) carries the id as a whole token. */
function bodyCarriesId(body: Buffer | null, id: string): boolean {
  return body !== null && idToken(id).test(body.toString('latin1'));
}

/** `address` with the id `from` replaced by `to` where it is a whole path segment or query value. */
function retarget(address: string, from: string, to: string): string {
  const url = new URL(address);
  url.pathname = url.pathname
    .split('/')
    .map((s) => (decodeSegment(s) === from ? encodeURIComponent(to) : s))
    .join('/');
  if ([...url.searchParams.values()].includes(from)) {
    url.search = new URLSearchParams([...url.searchParams].map(([k, v]) => [k, v === from ? to : v])).toString();
  }
  return url.toString();
}

/** `body` with every whole-token occurrence of the id `from` replaced by `to` (binary-safe). */
function retargetBody(body: Buffer, from: string, to: string): Buffer {
  return Buffer.from(body.toString('latin1').replace(idToken(from, 'g'), to), 'latin1');
}

/** The Owner on `page` deletes the volunteer at `detailUrl` through the screens; returns the captured request. */
export async function deleteVolunteerCapturing(page: Page, detailUrl: string): Promise<CapturedRequest> {
  const id = idOf(detailUrl);
  await page.goto(detailUrl);
  let sent: Request | undefined;
  const write = page.waitForRequest((r) => !READS.has(r.method()) && (carriesId(r.url(), id) || bodyCarriesId(r.postDataBuffer(), id)), { timeout: 15_000 });
  write.then((r) => (sent = r), () => undefined);
  await clickConfirmed(page, 'Delete', { done: () => sent !== undefined });
  const request = await write.catch(() => {
    throw new Error('No write request carrying the volunteer id followed "Delete" (research R8 replay)');
  });
  const response = await request.response();
  expect(response?.status(), 'the Owner deletes the volunteer through the screens').toBeLessThan(400);
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(await request.allHeaders())) {
    if (!name.startsWith(':') && !DROPPED_HEADERS.has(name.toLowerCase())) headers[name] = value;
  }
  return { method: request.method(), url: request.url(), headers, body: request.postDataBuffer(), id };
}

/**
 * Replays `captured` from `page`'s own signed-in session for the volunteer at `otherDetailUrl`;
 * returns the HTTP status (redirects not followed).
 */
export async function replayDelete(page: Page, captured: CapturedRequest, otherDetailUrl: string): Promise<number> {
  const to = idOf(otherDetailUrl);
  if (to === captured.id) throw new Error('A replay must target another volunteer than the captured one');
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(captured.headers)) {
    headers[name] = name.toLowerCase() === 'referer' && URL.canParse(value) ? retarget(value, captured.id, to) : value;
  }
  const response = await page.request.fetch(retarget(captured.url, captured.id, to), {
    method: captured.method,
    headers,
    ...(captured.body ? { data: retargetBody(captured.body, captured.id, to) } : {}),
    maxRedirects: 0,
    failOnStatusCode: false,
  });
  return response.status();
}
