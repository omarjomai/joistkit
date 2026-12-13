import { expect, test, type Page } from '@playwright/test';
import { action, expectNotFound, field, newUser, signUp } from '../../_support/app.ts';
import {
  addMember,
  createAuction,
  emailsMentioning,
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
} from '../../_support/auctions.ts';

/** Only the named transition is offered (null: none). */
async function expectOnlyAction(page: Page, name: 'Publish' | 'Start' | 'Close' | null): Promise<void> {
  for (const candidate of ['Publish', 'Start', 'Close'] as const) {
    if (candidate === name) await expect(action(page, candidate).first()).toBeVisible();
    else await expect(action(page, candidate)).toHaveCount(0);
  }
}

test('AC1 the first user is the owner; an added member sets a password from the email and signs in', async ({ page, browser, request }) => {
  test.slow();
  const owner = newUser('owner');
  await signUp(page, owner);
  await action(page, 'Members').first().click();
  await expect(page.getByRole('row').filter({ hasText: owner.name })).toContainText('Owner');

  const bidder = await addMember(page, browser, request, 'Bidder');
  await openAuctions(bidder.page);
  await action(page, 'Members').first().click();
  await expect(page.getByRole('row').filter({ hasText: bidder.user.name })).toContainText('Bidder');
  await bidder.context.close();
});

test('AC2 a new auction starts as Draft and bidders cannot see it', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 1);
  const bidder = bidders[0]!;
  const url = await createAuction(auctioneer.page, { title: 'Brass ship clock', startingPrice: 100, bidIncrement: 10, endsAt: inHours(48) });
  await expectStatus(auctioneer.page, 'Draft');

  await openAuctions(bidder.page);
  await expect(bidder.page.getByText('Brass ship clock', { exact: true })).toHaveCount(0);
  await bidder.page.goto(url);
  await expectNotFound(bidder.page);
  for (const m of [auctioneer, bidder]) await m.context.close();
});

test('AC3 Publish, Start and Close move an auction forward, only for staff and only in the matching state', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 1);
  const bidder = bidders[0]!;
  const staff = auctioneer.page;
  const url = await createAuction(staff, { title: 'Oak writing desk', startingPrice: 300, bidIncrement: 20, endsAt: inHours(48) });
  await expectOnlyAction(staff, 'Publish');
  await moveTo(staff, 'Publish', 'Published');
  await expectOnlyAction(staff, 'Start');

  await bidder.page.goto(url);
  await expectStatus(bidder.page, 'Published');
  await expectOnlyAction(bidder.page, null);

  // Owners can move auctions too.
  await page.goto(url);
  await expectOnlyAction(page, 'Start');
  await moveTo(page, 'Start', 'Live');

  await bidder.page.reload();
  await expectStatus(bidder.page, 'Live');
  await expectOnlyAction(bidder.page, null);

  await staff.reload();
  await expectOnlyAction(staff, 'Close');
  await moveTo(staff, 'Close', 'Closed');
  await expectOnlyAction(staff, null);
  for (const m of [auctioneer, bidder]) await m.context.close();
});

test('AC4 a first bid reaches the starting price, later bids beat the highest by the increment', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 2);
  const [first, second] = bidders as [Member, Member];
  const url = await liveAuction(auctioneer, 'Persian rug');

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
  for (const m of [auctioneer, ...bidders]) await m.context.close();
});

test('AC5 of two bids of the same amount at the same time, only one is accepted', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 2);
  const [a, b] = bidders as [Member, Member];
  const url = await liveAuction(auctioneer, 'Silver tea set');
  for (const m of bidders) {
    await m.page.goto(url);
    await field(m.page, 'Amount').fill('200');
  }
  await Promise.all(bidders.map((m) => m.page.getByRole('button', { name: 'Place bid', exact: true }).click()));
  await a.page.reload();
  await expectHighestBid(a.page, 200);

  // Had both bids been accepted, the earlier one would now be beaten, and its bidder told so.
  // A tie beats nobody: neither bidder may receive an outbid email.
  await page.waitForTimeout(5000);
  expect(await emailsMentioning(request, a.user.email, 'outbid')).toBe(0);
  expect(await emailsMentioning(request, b.user.email, 'outbid')).toBe(0);
  for (const m of [auctioneer, ...bidders]) await m.context.close();
});

test('AC6 a bidder whose bid is beaten receives an outbid email naming the auction', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 2);
  const [first, second] = bidders as [Member, Member];
  const url = await liveAuction(auctioneer, 'Bronze horse statue');
  await first.page.goto(url);
  await placeBid(first.page, 100);
  await expectHighestBid(first.page, 100);
  await second.page.goto(url);
  await placeBid(second.page, 120);
  await expectHighestBid(second.page, 120);

  // Emails about this auction mention its title.
  expect(await latestEmailMentioning(request, first.user.email, 'Bronze')).toMatch(/outbid/i);
  for (const m of [auctioneer, ...bidders]) await m.context.close();
});

test('AC7 after Close the highest bidder is the winner, is emailed, and bidding stops', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 2);
  const [first, second] = bidders as [Member, Member];
  const url = await liveAuction(auctioneer, 'Victorian mirror');
  await first.page.goto(url);
  await placeBid(first.page, 100);
  await expectHighestBid(first.page, 100);
  await second.page.goto(url);
  await placeBid(second.page, 150);
  await expectHighestBid(second.page, 150);

  await auctioneer.page.reload();
  await moveTo(auctioneer.page, 'Close', 'Closed');
  await expectWinner(auctioneer.page, second.user.name);

  expect(await latestEmailMentioning(request, second.user.email, 'Victorian')).toMatch(/\bwon\b/i);

  await first.page.reload();
  await expectStatus(first.page, 'Closed');
  if ((await action(first.page, 'Place bid').count()) > 0) await expectBidRejected(first.page, 500, 150);
  await expectHighestBid(first.page, 150);
  for (const m of [auctioneer, ...bidders]) await m.context.close();
});
