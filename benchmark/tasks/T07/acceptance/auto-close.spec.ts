import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type APIRequestContext, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { action, field, newSession, newUser, signIn, signUp } from '../../_support/app.ts';
import { addMember, createAuction, emailsMentioning, expectHighestBid, expectStatus, expectWinner, latestEmailMentioning, moveTo, placeBid } from '../../_support/auctions.ts';

/*
 * Every criterion waits for the same thing: "Ends at" to pass, then the automatic close. "Ends at"
 * takes whole minutes (a datetime-local field), so one wait can approach two minutes. The tests
 * therefore share one scene, built once by whichever test runs first: two auction houses whose
 * auctions all end at the same minute. Each test then signs in on its own and checks its part.
 *
 * The scene is also saved to a file of this Playwright run, because Playwright starts a new worker
 * after a failed test: on a start state without the feature, the later tests reuse the scene and fail
 * at once instead of setting it up and waiting again.
 *
 * House A: an auctioneer, two bidders, a Live auction with bids, a Live auction without bids, a
 * Draft and a Published auction. Nobody has a page of house A open after "Ends at": the winner's
 * email must arrive by itself (AC2). House B: a Live auction where one bidder bids before "Ends at"
 * and another bids half a second after it, most likely before any automatic close has run (AC4).
 */

/** "within 2 minutes" (AC1). */
const LIMIT_MS = 120_000;
/** Time left to prepare the auctions once the members exist; "Ends at" is the next whole minute after it. */
const PREPARE_MS = 50_000;

test.describe.configure({ timeout: 7 * 60_000 });

const TITLES = {
  withBids: 'Walnut music box',
  noBids: 'Pewter candle snuffer',
  draft: 'Enamel brooch',
  published: 'Copper kettle',
  late: 'Marble bookends',
} as const;

interface Account {
  name: string;
  email: string;
  password: string;
}

interface Scene {
  /** The Playwright run that built the scene. */
  run: string;
  /** Set when building failed: the other tests fail at once with it. */
  error?: string;
  endsAt: number;
  houseA: { owner: Account; auctioneer: Account; first: Account; second: Account };
  houseB: { owner: Account; first: Account; second: Account };
  urls: Record<keyof typeof TITLES, string>;
  /** The email to the highest bidder of the auction with bids, if it arrived in time with no page open. */
  wonEmail: string | null;
  /** What happened to the late bid of house B (shown as an annotation of AC4). */
  lateBid: string;
}

const account = ({ name, email, password }: Account): Account => ({ name, email, password });
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sleepUntil = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms - Date.now())));

/** Workers of one Playwright run share its process as parent. */
const runId = (): string => `${process.ppid} ${process.env.APP_BASE_URL ?? ''}`;
const sceneFile = (): string => path.join(test.info().project.outputDir, 't07-auto-close-scene.json');

let building: Promise<Scene> | undefined;

function scene(browser: Browser, request: APIRequestContext): Promise<Scene> {
  building ??= loadOrBuild(browser, request);
  return building;
}

async function loadOrBuild(browser: Browser, request: APIRequestContext): Promise<Scene> {
  const file = sceneFile();
  if (existsSync(file)) {
    const saved = JSON.parse(readFileSync(file, 'utf8')) as Scene;
    if (saved.run === runId()) {
      if (saved.error) throw new Error(`The shared auctions could not be set up: ${saved.error}`);
      return saved;
    }
  }
  mkdirSync(path.dirname(file), { recursive: true });
  try {
    const built = await build(browser, request);
    writeFileSync(file, JSON.stringify(built));
    return built;
  } catch (err) {
    writeFileSync(file, JSON.stringify({ run: runId(), error: err instanceof Error ? err.message : String(err) }));
    throw err;
  }
}

async function build(browser: Browser, request: APIRequestContext): Promise<Scene> {
  const sessions: BrowserContext[] = [];
  const session = async (): Promise<Page> => {
    const s = await newSession(browser);
    sessions.push(s.context);
    return s.page;
  };
  try {
    const ownerA = newUser('owner');
    const houseA = await session();
    await signUp(houseA, ownerA);
    const auctioneer = await addMember(houseA, browser, request, 'Auctioneer');
    const first = await addMember(houseA, browser, request, 'Bidder');
    const second = await addMember(houseA, browser, request, 'Bidder');
    const ownerB = newUser('owner');
    const houseB = await session();
    await signUp(houseB, ownerB);
    const firstB = await addMember(houseB, browser, request, 'Bidder');
    const secondB = await addMember(houseB, browser, request, 'Bidder');
    sessions.push(...[auctioneer, first, second, firstB, secondB].map((m) => m.context));

    const endsAt = Math.ceil((Date.now() + PREPARE_MS) / 60_000) * 60_000;
    const auction = (title: string) => ({ title, startingPrice: 100, bidIncrement: 10, endsAt: new Date(endsAt) });
    const staff = auctioneer.page;
    const withBids = await createAuction(staff, auction(TITLES.withBids));
    await moveTo(staff, 'Publish', 'Published');
    await moveTo(staff, 'Start', 'Live');
    const noBids = await createAuction(staff, auction(TITLES.noBids));
    await moveTo(staff, 'Publish', 'Published');
    await moveTo(staff, 'Start', 'Live');
    const published = await createAuction(staff, auction(TITLES.published));
    await moveTo(staff, 'Publish', 'Published');
    const draft = await createAuction(staff, auction(TITLES.draft));
    const late = await createAuction(houseB, auction(TITLES.late));
    await moveTo(houseB, 'Publish', 'Published');
    await moveTo(houseB, 'Start', 'Live');

    // The second bidder bids last, so the only email to them about this auction is the won email.
    await first.page.goto(withBids);
    await placeBid(first.page, 100);
    await expectHighestBid(first.page, 100);
    await second.page.goto(withBids);
    await placeBid(second.page, 120);
    await expectHighestBid(second.page, 120);
    await firstB.page.goto(late);
    await placeBid(firstB.page, 100);
    await expectHighestBid(firstB.page, 100);
    await secondB.page.goto(late);
    await expectHighestBid(secondB.page, 100);
    await field(secondB.page, 'Amount').fill('150');
    if (Date.now() > endsAt - 2000) throw new Error('Setting up took too long: "Ends at" came before every auction was ready');

    // Nobody has a page open from now on, except the late bidder of house B.
    for (const context of sessions) if (context !== secondB.context) await context.close();

    await sleepUntil(endsAt + 500);
    // The page has been open since before "Ends at"; if the auction closed first, its form may be gone.
    let lateBid = 'not placed: the bid form was gone (the auction had already closed)';
    const before = await secondB.page.locator('body').innerText();
    try {
      await secondB.page.getByRole('button', { name: 'Place bid', exact: true }).click({ timeout: 3000 });
      lateBid = `placed ${Date.now() - endsAt} ms after "Ends at"`;
      await expect.poll(() => secondB.page.locator('body').innerText(), { timeout: 10_000 }).not.toBe(before);
    } catch {
      if (lateBid.startsWith('placed')) lateBid += ', with no visible answer';
    }
    await secondB.context.close();

    let wonEmail: string | null = null;
    while (wonEmail === null && Date.now() < endsAt + LIMIT_MS) {
      if ((await emailsMentioning(request, second.user.email, 'Walnut')) > 0) wonEmail = await latestEmailMentioning(request, second.user.email, 'Walnut');
      else await sleepUntil(Date.now() + 2000);
    }

    return {
      run: runId(),
      endsAt,
      houseA: { owner: account(ownerA), auctioneer: account(auctioneer.user), first: account(first.user), second: account(second.user) },
      houseB: { owner: account(ownerB), first: account(firstB.user), second: account(secondB.user) },
      urls: { withBids, noBids, draft, published, late },
      wonEmail,
      lateBid,
    };
  } finally {
    for (const context of sessions) await context.close().catch(() => undefined);
  }
}

/** Opens the auction and reloads it until it shows "Closed", at the latest 2 minutes after "Ends at". */
async function openClosed(page: Page, url: string, endsAt: number): Promise<void> {
  await page.goto(url);
  await expect(async () => {
    await page.reload();
    await expect(page.getByText('Closed', { exact: true }).first()).toBeVisible({ timeout: 2000 });
  }, '"Closed" within 2 minutes of "Ends at"').toPass({ timeout: Math.max(endsAt + LIMIT_MS - Date.now(), 10_000), intervals: [3000] });
}

test('AC1 a Live auction whose "Ends at" has passed becomes Closed within 2 minutes on its own and shows "Closed automatically"', async ({ page, browser, request }) => {
  const s = await scene(browser, request);
  await signIn(page, s.houseA.auctioneer);
  for (const url of [s.urls.withBids, s.urls.noBids]) {
    await openClosed(page, url, s.endsAt);
    await expect(page.getByText('Closed automatically').first()).toBeVisible();
  }
});

test('AC2 with bids, the highest bidder is the Winner and gets the won email, with nobody on the page', async ({ page, browser, request }) => {
  const s = await scene(browser, request);
  await signIn(page, s.houseA.auctioneer);
  await openClosed(page, s.urls.withBids, s.endsAt);
  await expectWinner(page, s.houseA.second.name);
  await expectHighestBid(page, 120);
  // The same email as after a manual close (T02 AC7), sent while nobody had the auction open.
  expect(s.wonEmail, 'an email about the auction to its highest bidder within 2 minutes of "Ends at"').not.toBeNull();
  expect(s.wonEmail).toMatch(/\bwon\b/i);
});

test('AC3 without bids, it closes with no winner and nobody is emailed', async ({ page, browser, request }) => {
  const s = await scene(browser, request);
  await signIn(page, s.houseA.auctioneer);
  await openClosed(page, s.urls.noBids, s.endsAt);
  const members = Object.values(s.houseA);
  for (const m of members) await expect(page.locator('body')).not.toContainText(new RegExp(`Winner\\W{0,6}${escape(m.name)}`));
  // The won email of the other auction, closed with this one, has already arrived (see the scene).
  await page.waitForTimeout(5000);
  for (const m of members) expect(await emailsMentioning(request, m.email, 'Pewter'), `emails to ${m.name} about the auction`).toBe(0);
});

test('AC4 a bid placed after "Ends at" is rejected, even before the automatic close has run', async ({ page, browser, request }) => {
  const s = await scene(browser, request);
  test.info().annotations.push({ type: 'late bid', description: s.lateBid });
  await signIn(page, s.houseB.owner);
  await page.goto(s.urls.late);
  await expect(page.getByText(TITLES.late).first()).toBeVisible();
  await expectHighestBid(page, 100);
});

test('AC5 Draft and Published auctions whose "Ends at" has passed are not changed, while a Live one closed automatically', async ({ page, browser, request }) => {
  const s = await scene(browser, request);
  await signIn(page, s.houseA.auctioneer);
  // Control: a Live auction with the same "Ends at" was closed automatically.
  await openClosed(page, s.urls.noBids, s.endsAt);
  await expect(page.getByText('Closed automatically').first()).toBeVisible();

  await page.goto(s.urls.draft);
  await expectStatus(page, 'Draft');
  await expect(action(page, 'Publish').first()).toBeVisible();
  await expect(page.getByText('Closed automatically')).toHaveCount(0);
  await page.goto(s.urls.published);
  await expectStatus(page, 'Published');
  await expect(action(page, 'Start').first()).toBeVisible();
  await expect(page.getByText('Closed automatically')).toHaveCount(0);
});
