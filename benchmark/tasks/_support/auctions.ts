// Helpers for the online-auction tasks (T02, T07, T09). They rely only on the UI vocabulary of
// those task contracts. Amounts stay below 1000 so no thousands separator can get in the way.
import { expect, type APIRequestContext, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { action, appLinkIn, choose, clickConfirmed, expectSaved, field, latestEmailTo, newUser, signIn, signUp, type User } from './app.ts';

export interface Member {
  user: User;
  context: BrowserContext;
  page: Page;
}

export interface AuctionData {
  title: string;
  description?: string;
  startingPrice: number;
  bidIncrement: number;
  endsAt: Date;
}

export const inHours = (hours: number): Date => new Date(Date.now() + hours * 3600_000);

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function openAuctions(page: Page): Promise<void> {
  await action(page, 'Auctions').first().click();
  await expect(page.getByRole('heading', { name: 'Auctions', exact: true })).toBeVisible();
}

/**
 * The owner on `page` adds a member with `role`; the member sets a password from the emailed link,
 * then signs in from a fresh session, which is returned.
 */
export async function addMember(page: Page, browser: Browser, request: APIRequestContext, role: 'Auctioneer' | 'Bidder'): Promise<Member> {
  const user = newUser(role.toLowerCase());
  await action(page, 'Members').first().click();
  await action(page, 'Add member').first().click();
  await field(page, 'Name').fill(user.name);
  await field(page, 'Email').fill(user.email);
  await choose(page, 'Role', role);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expectSaved(page, user.name);

  const mail = await latestEmailTo(request, user.email);
  const setup = await browser.newContext();
  try {
    const link = await setup.newPage();
    await link.goto(appLinkIn(`${mail.text}\n${mail.html}`));
    // A "confirm password" field, if the app has one, gets the same password.
    const passwords = link.locator('input[type="password"]');
    await expect(passwords.first()).toBeVisible();
    for (const input of await passwords.all()) await input.fill(user.password);
    await link.getByRole('button', { name: 'Set password', exact: true }).click();
    await expect(link.getByRole('button', { name: 'Set password', exact: true })).toBeHidden();
  } finally {
    await setup.close();
  }

  const context = await browser.newContext();
  const memberPage = await context.newPage();
  await signIn(memberPage, user);
  return { user, context, page: memberPage };
}

/** An auction house: the owner on `page`, an auctioneer, and `bidders` bidders, all signed in. */
export async function house(page: Page, browser: Browser, request: APIRequestContext, bidders: number): Promise<{ auctioneer: Member; bidders: Member[] }> {
  await signUp(page, newUser('owner'));
  const auctioneer = await addMember(page, browser, request, 'Auctioneer');
  const list: Member[] = [];
  for (let i = 0; i < bidders; i++) list.push(await addMember(page, browser, request, 'Bidder'));
  return { auctioneer, bidders: list };
}

/** Creates an auction from the list and returns the address of its page. */
export async function createAuction(page: Page, a: AuctionData): Promise<string> {
  await openAuctions(page);
  await action(page, 'New auction').first().click();
  await field(page, 'Title').fill(a.title);
  await field(page, 'Description').fill(a.description ?? `${a.title}, in good condition.`);
  await field(page, 'Starting price').fill(String(a.startingPrice));
  await field(page, 'Bid increment').fill(String(a.bidIncrement));
  const endsAt = field(page, 'Ends at');
  const local = await localDateTime(page, a.endsAt);
  // A date-only "Ends at" takes the day (the auction then ends at that day's start).
  await endsAt.fill((await endsAt.getAttribute('type')) === 'date' ? local.slice(0, 10) : local);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expectSaved(page, a.title);
  await openAuction(page, a.title);
  return page.url();
}

/** An auction the auctioneer has created, published and started; returns its address. */
export async function liveAuction(auctioneer: Member, title: string): Promise<string> {
  const url = await createAuction(auctioneer.page, { title, startingPrice: 100, bidIncrement: 10, endsAt: inHours(48) });
  await moveTo(auctioneer.page, 'Publish', 'Published');
  await moveTo(auctioneer.page, 'Start', 'Live');
  return url;
}

/** A datetime-local value for `date` in the browser's own time zone. */
async function localDateTime(page: Page, date: Date): Promise<string> {
  return page.evaluate((ms) => {
    const d = new Date(ms);
    const two = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
  }, date.getTime());
}

/** From the auctions list, opens the page of the auction with this title. */
export async function openAuction(page: Page, title: string): Promise<void> {
  await openAuctions(page);
  const listUrl = page.url();
  await page.getByText(title, { exact: true }).first().click();
  await expect(page).not.toHaveURL(listUrl);
  await expect(page.getByText(title).first()).toBeVisible();
}

/** The status as a visible text of its own (a status filter's hidden <option> does not count). */
const statusText = (page: Page, status: string): Locator => page.getByText(status, { exact: true }).filter({ visible: true }).first();

export async function expectStatus(page: Page, status: string): Promise<void> {
  await expect(statusText(page, status)).toBeVisible();
}

/**
 * Clicks a status action (answering an in-page confirmation named like the action, if the app asks)
 * and waits for the new status. T09 adds "Mark as paid" and its statuses: a close with bids ends in
 * "Awaiting payment", not "Closed".
 */
export async function moveTo(
  page: Page,
  actionName: 'Publish' | 'Start' | 'Close' | 'Mark as paid',
  status: 'Published' | 'Live' | 'Closed' | 'Awaiting payment' | 'Paid',
): Promise<void> {
  await clickConfirmed(page, actionName, { done: statusText(page, status) });
  await expectStatus(page, status);
}

/**
 * The amounts the screen shows as the "Highest bid", read at each visible "Highest bid" label (the
 * deepest element holding the words):
 * - a bare label in a block of its own with exactly one number and no other words (a stat card,
 *   the value above or below the label: "150" / "Highest bid");
 * - else the value that follows the words "Highest bid" by at most 6 non-digits, read from the
 *   label to the end of its surroundings (the nearest element holding more than the label):
 *   "Highest bid: 150" in one element, a label and value pair (dt/dd, a row), "Highest bid (USD)"
 *   then "150". A value that is missing ("—" in its own card) is not read from the next card.
 */
async function highestBidsShown(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const LABEL = 'Highest bid';
    const amounts: number[] = [];
    const flat = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();
    const holdsLabel = (el: Element): boolean => flat(el.textContent).includes(LABEL);
    for (const el of document.body.querySelectorAll('*')) {
      if (!holdsLabel(el) || [...el.children].some(holdsLabel) || !(el as HTMLElement).checkVisibility()) continue;
      const text = flat(el.textContent);
      if (text.replace(/:$/, '') === LABEL) {
        let block = el.parentElement;
        while (block && block !== document.body && !/\d/.test(block.innerText)) block = block.parentElement;
        const numbers = block && block !== document.body ? (block.innerText.match(/\d+(?:[.,]\d+)?/g) ?? []) : [];
        if (numbers.length === 1 && ((block!.innerText.replace(LABEL, '').replace(numbers[0]!, '').match(/\p{L}/gu) ?? []).length <= 3)) {
          amounts.push(Number(numbers[0]!.replace(',', '.')));
          continue;
        }
      }
      let scope = el.parentElement;
      while (scope && scope !== document.body && flat(scope.textContent) === text) scope = scope.parentElement;
      if (!scope) continue;
      const fromLabel = document.createRange();
      fromLabel.setStartBefore(el);
      fromLabel.setEnd(scope, scope.childNodes.length);
      const next = /Highest bid\D{0,6}(\d+)/.exec(flat(fromLabel.toString()));
      if (next) amounts.push(Number(next[1]));
    }
    return amounts;
  });
}

export async function expectHighestBid(page: Page, amount: number): Promise<void> {
  await expect.poll(() => highestBidsShown(page), { message: `"Highest bid" shows ${amount}` }).toContain(amount);
}

async function expectNotHighestBid(page: Page, amount: number): Promise<void> {
  await expect.poll(() => highestBidsShown(page), { message: `"Highest bid" does not show ${amount}` }).not.toContain(amount);
}

export async function placeBid(page: Page, amount: number): Promise<void> {
  await field(page, 'Amount').fill(String(amount));
  await page.getByRole('button', { name: 'Place bid', exact: true }).click();
}

/**
 * Places a bid that must be refused: a message appears and the highest bid stays `highest`. The
 * message may be text on the page, a browser alert, or the browser's own validation message (a
 * form with min/required that is not novalidate); keeping "Place bid" disabled for the amount is a
 * refusal too, with one of those messages. A busy label ("Placing…") does not count as the message.
 */
export async function expectBidRejected(page: Page, amount: number, highest: number | null): Promise<void> {
  const body = page.locator('body');
  const before = await body.innerText();
  let dialogShown = false;
  const onDialog = (): void => void (dialogShown = true);
  page.on('dialog', onDialog);
  try {
    const button = page.getByRole('button', { name: 'Place bid', exact: true });
    await field(page, 'Amount').fill(String(amount));
    const clicked = await button.click({ timeout: 3_000 }).then(
      () => true,
      async (error: unknown) => {
        if (await button.isDisabled({ timeout: 1_000 }).catch(() => false)) return false;
        throw error;
      },
    );
    // A busy label is not the answer: wait (5 s at most) until "Place bid" is back. An app may also
    // answer by removing the bid form (an auction that closed meanwhile); the page is then judged as it is.
    if (clicked) await button.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
    // Bounded: the button may be gone with its form.
    const nativeRefusal = (): Promise<boolean> =>
      button
        .evaluate(
          (el) => {
            const b = el as HTMLButtonElement;
            const form = b.form;
            if (!form || b.type !== 'submit' || form.noValidate || b.formNoValidate) return false;
            return [...form.elements].some((e) => (e as HTMLInputElement).willValidate && !(e as HTMLInputElement).validity.valid);
          },
          undefined,
          { timeout: 1_000 },
        )
        .catch(() => false);
    await expect
      .poll(async () => dialogShown || (await body.innerText()) !== before || (clicked && (await nativeRefusal())), { message: 'a message should appear' })
      .toBe(true);
  } finally {
    page.off('dialog', onDialog);
  }
  if (highest !== null) await expectHighestBid(page, highest);
  await expectNotHighestBid(page, amount);
}

/** The page shows the "Winner": the name (or `email`, when given) right after the label, or right before it. */
export async function expectWinner(page: Page, name: string, email?: string): Promise<void> {
  const who = [name, ...(email === undefined ? [] : [email])].map(escape).join('|');
  await expect(page.locator('body')).toContainText(new RegExp(`Winner\\W{0,6}(?:${who})|(?:${who})\\W{0,6}\\(?Winner`));
}

interface Found {
  messages?: { ID: string }[];
}

async function search(request: APIRequestContext, to: string, words: string): Promise<{ ID: string }[]> {
  const base = process.env.MAILPIT_URL;
  if (!base) throw new Error('MAILPIT_URL is not set');
  const res = await request.get(`${base}/api/v1/search`, { params: { query: `to:"${to}" ${words}` } });
  return ((await res.json()) as Found).messages ?? [];
}

/** Number of emails to `to` whose subject or text contains `words` (Mailpit full-text search). */
export async function emailsMentioning(request: APIRequestContext, to: string, words: string): Promise<number> {
  return (await search(request, to, words)).length;
}

/** Subject and body of the latest email to `to` that contains `words`, waiting for it to arrive. */
export async function latestEmailMentioning(request: APIRequestContext, to: string, words: string, timeoutMs = 30_000): Promise<string> {
  let id: string | undefined;
  await expect.poll(async () => (id = (await search(request, to, words))[0]?.ID), { timeout: timeoutMs, message: `an email to ${to} about ${words}` }).toBeTruthy();
  const base = process.env.MAILPIT_URL!;
  const msg = (await (await request.get(`${base}/api/v1/message/${id}`)).json()) as { Subject: string; Text: string; HTML: string };
  return [msg.Subject, msg.Text, msg.HTML].join('\n');
}
