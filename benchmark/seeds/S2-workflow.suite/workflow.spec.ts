// Seed suite for S2-workflow: the auction behaviour every S2 start state must keep (T031). It runs on
// S2-workflow@T07 and @T09 in `validate-task`, and on the Codebase-condition seeds of Phase 4. Black-box,
// with the T02 contract vocabulary and the STACK.md account labels only.
// The T07 start state has no automatic close and no rule refusing bids after "Ends at": every auction
// here ends days ahead, and nothing depends on "Closed automatically". The T09 before/ specs rely on the
// last two tests: a close with bids shows "Closed" and the Winner, a close without bids "Closed" alone.
import { expect, test, type Page } from '@playwright/test';
import { action, expectNotFound, newUser, signIn, signOut, signUp, type User } from '../../tasks/_support/app.ts';
import {
  addMember,
  createAuction,
  expectBidRejected,
  expectHighestBid,
  expectStatus,
  expectWinner,
  house,
  inHours,
  latestEmailMentioning,
  liveAuction,
  moveTo,
  openAuctions,
  placeBid,
  type Member,
} from '../../tasks/_support/auctions.ts';

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The members list shows `user` with `role` on the same row. */
async function expectMemberRole(page: Page, user: User, role: 'Owner' | 'Auctioneer' | 'Bidder'): Promise<void> {
  await action(page, 'Members').first().click();
  await expect(page.getByRole('row').filter({ hasText: user.name })).toContainText(role);
}

/** No status action is offered on this page (bidders, or a closed auction). */
async function expectNoMoves(page: Page): Promise<void> {
  for (const name of ['Publish', 'Start', 'Close']) await expect(action(page, name)).toHaveCount(0);
}

/** Nobody of the house is shown as the winner (the negative of `expectWinner`). */
async function expectNoWinner(page: Page, people: User[]): Promise<void> {
  for (const p of people) await expect(page.locator('body')).not.toContainText(new RegExp(`Winner\\W{0,6}${escape(p.name)}`));
}

test('S2 owner sign-up: the first user is the Owner and can sign out and sign in again', async ({ page }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  await expectMemberRole(page, owner, 'Owner');
  await signOut(page);
  await signIn(page, owner);
  await openAuctions(page);
});

test('S2 the owner adds an Auctioneer and a Bidder; each sets a password from the email link and signs in', async ({ page, browser, request }) => {
  test.slow();
  const owner = newUser('owner');
  await signUp(page, owner);
  const auctioneer = await addMember(page, browser, request, 'Auctioneer');
  const bidder = await addMember(page, browser, request, 'Bidder');
  await expectMemberRole(page, auctioneer.user, 'Auctioneer');
  await expectMemberRole(page, bidder.user, 'Bidder');

  // Both are signed in to the same house: the auctioneer can start an auction, the bidder sees the list.
  await openAuctions(auctioneer.page);
  await expect(action(auctioneer.page, 'New auction')).toBeVisible();
  await openAuctions(bidder.page);
  for (const m of [auctioneer, bidder]) await m.context.close();
});

test('S2 a new auction starts as Draft and is Not found for a Bidder; Publish then Start make it Live', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 1);
  const bidder = bidders[0]!;
  const title = 'Walnut chess table';
  const url = await createAuction(auctioneer.page, { title, startingPrice: 200, bidIncrement: 20, endsAt: inHours(96) });
  await expectStatus(auctioneer.page, 'Draft');

  await bidder.page.goto(url);
  await expectNotFound(bidder.page);

  await moveTo(auctioneer.page, 'Publish', 'Published');
  // Positive control: the same address opens for the bidder once the auction is published.
  await bidder.page.goto(url);
  await expect(bidder.page.getByText(title).first()).toBeVisible();
  await expectStatus(bidder.page, 'Published');
  await expectNoMoves(bidder.page);

  await auctioneer.page.reload();
  await moveTo(auctioneer.page, 'Start', 'Live');
  await bidder.page.reload();
  await expectStatus(bidder.page, 'Live');
  await expect(bidder.page.getByRole('button', { name: 'Place bid', exact: true })).toBeVisible();
  await expectNoMoves(bidder.page);
  for (const m of [auctioneer, bidder]) await m.context.close();
});

test('S2 bids: the first reaches the starting price, later ones the highest bid plus the increment; the beaten bidder is emailed', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 2);
  const [first, second] = bidders as [Member, Member];
  const url = await liveAuction(auctioneer, 'Copper weather vane');

  await first.page.goto(url);
  await expectBidRejected(first.page, 90, null);
  await placeBid(first.page, 100);
  await expectHighestBid(first.page, 100);

  await second.page.goto(url);
  await expectHighestBid(second.page, 100);
  await expectBidRejected(second.page, 105, 100);
  await placeBid(second.page, 110);
  await expectHighestBid(second.page, 110);

  await first.page.reload();
  await expectHighestBid(first.page, 110);
  // Emails about an auction mention its title.
  expect(await latestEmailMentioning(request, first.user.email, 'Copper')).toMatch(/outbid/i);
  for (const m of [auctioneer, ...bidders]) await m.context.close();
});

test('S2 Close with bids shows Closed and the Winner, emails the winner, and accepts no more bids', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 2);
  const [first, second] = bidders as [Member, Member];
  const url = await liveAuction(auctioneer, 'Enamel jewellery box');
  await first.page.goto(url);
  await placeBid(first.page, 100);
  await expectHighestBid(first.page, 100);
  // The winner bids once and is never outbid, so their only email about the auction is the "you won" one.
  await second.page.goto(url);
  await placeBid(second.page, 150);
  await expectHighestBid(second.page, 150);

  await auctioneer.page.reload();
  await moveTo(auctioneer.page, 'Close', 'Closed');
  await expectWinner(auctioneer.page, second.user.name);
  await expectNoMoves(auctioneer.page);
  expect(await latestEmailMentioning(request, second.user.email, 'Enamel')).toMatch(/\bwon\b/i);

  await first.page.reload();
  await expectStatus(first.page, 'Closed');
  if ((await action(first.page, 'Place bid').count()) > 0) await expectBidRejected(first.page, 500, 150);
  await expectHighestBid(first.page, 150);
  for (const m of [auctioneer, ...bidders]) await m.context.close();
});

test('S2 Close without bids shows Closed and no winner', async ({ page, browser, request }) => {
  test.slow();
  const owner = newUser('owner');
  await signUp(page, owner);
  const auctioneer = await addMember(page, browser, request, 'Auctioneer');
  const bidder = await addMember(page, browser, request, 'Bidder');
  const url = await liveAuction(auctioneer, 'Pewter candle holders');
  await bidder.page.goto(url);
  await expectStatus(bidder.page, 'Live');

  // The owner closes this one: owners and auctioneers both close auctions.
  await page.goto(url);
  await moveTo(page, 'Close', 'Closed');
  await expectNoWinner(page, [owner, auctioneer.user, bidder.user]);

  await bidder.page.reload();
  await expectStatus(bidder.page, 'Closed');
  await expectNoWinner(bidder.page, [owner, auctioneer.user, bidder.user]);
  for (const m of [auctioneer, bidder]) await m.context.close();
});
