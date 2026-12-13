import { expect, test, type Page } from '@playwright/test';
import { action, choose, newUser, signUp } from '../../_support/app.ts';
import {
  addMember,
  createAuction,
  expectHighestBid,
  expectStatus,
  expectWinner,
  house,
  inHours,
  liveAuction,
  moveTo,
  openAuctions,
  placeBid,
} from '../../_support/auctions.ts';

/** An auction the user on `page` (an Owner) creates, publishes and starts; returns its address. */
async function ownLiveAuction(page: Page, title: string): Promise<string> {
  const url = await createAuction(page, { title, startingPrice: 100, bidIncrement: 10, endsAt: inHours(48) });
  await moveTo(page, 'Publish', 'Published');
  await moveTo(page, 'Start', 'Live');
  return url;
}

/** The "Status" filter offers `name`: an option of a select, or a radio button (as choose() accepts). */
async function expectFilterOption(page: Page, name: string): Promise<void> {
  await expect(page.getByRole('option', { name, exact: true }).or(page.getByRole('radio', { name, exact: true })).first()).toBeAttached();
}

test('AC1 closing an auction with a winner sets Awaiting payment; closing one without bids sets Closed', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 1);
  const bidder = bidders[0]!;
  const staff = auctioneer.page;
  const sold = await liveAuction(auctioneer, 'Copper weather vane');
  const unsold = await liveAuction(auctioneer, 'Glass paperweight');

  await bidder.page.goto(sold);
  await placeBid(bidder.page, 100);
  await expectHighestBid(bidder.page, 100);

  await staff.goto(sold);
  await moveTo(staff, 'Close', 'Awaiting payment');
  await expectWinner(staff, bidder.user.name);
  await bidder.page.reload();
  await expectStatus(bidder.page, 'Awaiting payment');

  await staff.goto(unsold);
  await moveTo(staff, 'Close', 'Closed');
  await staff.reload();
  await expectStatus(staff, 'Closed');
  for (const m of [auctioneer, bidder]) await m.context.close();
});

test('AC2 an Owner can Mark as paid an auction awaiting payment, which becomes Paid; Auctioneers and Bidders cannot', async ({ page, browser, request }) => {
  test.slow();
  const { auctioneer, bidders } = await house(page, browser, request, 1);
  const bidder = bidders[0]!;
  const url = await liveAuction(auctioneer, 'Walnut chess table');
  await bidder.page.goto(url);
  await placeBid(bidder.page, 120);
  await expectHighestBid(bidder.page, 120);
  await auctioneer.page.reload();
  await action(auctioneer.page, 'Close').first().click();
  await expect(action(auctioneer.page, 'Close')).toHaveCount(0);

  // Positive control: the Owner is offered the action on this very auction.
  await page.goto(url);
  await expect(action(page, 'Mark as paid').first()).toBeVisible();
  await expectStatus(page, 'Awaiting payment');

  for (const m of [auctioneer, bidder]) {
    await m.page.goto(url);
    await expectStatus(m.page, 'Awaiting payment');
    await expect(action(m.page, 'Mark as paid')).toHaveCount(0);
  }

  await moveTo(page, 'Mark as paid', 'Paid');
  for (const m of [auctioneer, bidder]) {
    await m.page.reload();
    await expectStatus(m.page, 'Paid');
  }
  for (const m of [auctioneer, bidder]) await m.context.close();
});

test('AC4 the Auctions list filters by Status Awaiting payment, Paid and Closed, and All shows them all again', async ({ page, browser, request }) => {
  test.slow();
  await signUp(page, newUser('owner'));
  await openAuctions(page);
  for (const name of ['All', 'Closed', 'Awaiting payment', 'Paid']) await expectFilterOption(page, name);

  const bidder = await addMember(page, browser, request, 'Bidder');
  const titles = { 'Awaiting payment': 'Pewter candle pair', Paid: 'Enamel snuff box', Closed: 'Cast iron doorstop' } as const;
  const awaiting = await ownLiveAuction(page, titles['Awaiting payment']);
  const paid = await ownLiveAuction(page, titles.Paid);
  const closed = await ownLiveAuction(page, titles.Closed);
  for (const url of [awaiting, paid]) {
    await bidder.page.goto(url);
    await placeBid(bidder.page, 100);
    await expectHighestBid(bidder.page, 100);
  }
  await page.goto(awaiting);
  await moveTo(page, 'Close', 'Awaiting payment');
  await page.goto(paid);
  await moveTo(page, 'Close', 'Awaiting payment');
  await moveTo(page, 'Mark as paid', 'Paid');
  await page.goto(closed);
  await moveTo(page, 'Close', 'Closed');

  // Which of the three auctions the list shows, read in one snapshot of the page: while a filter
  // loads, the list may briefly show none of them, which must not pass for "the others are hidden".
  const listed = async (): Promise<string[]> => {
    const text = await page.locator('body').innerText();
    return Object.entries(titles)
      .filter(([, title]) => text.includes(title))
      .map(([status]) => status);
  };
  await openAuctions(page);
  for (const status of ['Awaiting payment', 'Paid', 'Closed'] as const) {
    await choose(page, 'Status', status);
    await expect.poll(listed, { message: `the list filtered by "${status}" shows only that auction` }).toEqual([status]);
  }
  await choose(page, 'Status', 'All');
  await expect.poll(listed, { message: 'the list shows all auctions again with "All"' }).toEqual(Object.keys(titles));
  await bidder.context.close();
});
