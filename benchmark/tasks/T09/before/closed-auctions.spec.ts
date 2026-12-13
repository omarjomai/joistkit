// Runs on the start state, before the change (research R8): auctions closed under the original
// workflow, where every close ends "Closed". The acceptance spec existing.spec.ts loads what is saved.
import { test, type Page } from '@playwright/test';
import { newUser, signUp } from '../../_support/app.ts';
import { addMember, createAuction, expectHighestBid, expectWinner, inHours, moveTo, placeBid } from '../../_support/auctions.ts';
import { saveBeforeState } from '../../_support/before.ts';
import { CLOSED_BEFORE_CHANGE, type ClosedBeforeChange } from './state.ts';

/** An auction the user on `page` (an Owner) creates, publishes and starts; returns its address. */
async function ownLiveAuction(page: Page, title: string): Promise<string> {
  const url = await createAuction(page, { title, startingPrice: 100, bidIncrement: 10, endsAt: inHours(48) });
  await moveTo(page, 'Publish', 'Published');
  await moveTo(page, 'Start', 'Live');
  return url;
}

test('AC3 before the change, an Owner closes one auction with a winning bid and one without bids', async ({ page, browser, request }) => {
  test.slow();
  const owner = newUser('owner');
  await signUp(page, owner);
  const bidder = await addMember(page, browser, request, 'Bidder');
  const state: ClosedBeforeChange = {
    owner: { email: owner.email, password: owner.password },
    winnerName: bidder.user.name,
    withWinner: 'Mahogany music box',
    withoutBids: 'Tin toy train',
  };
  const sold = await ownLiveAuction(page, state.withWinner);
  const unsold = await ownLiveAuction(page, state.withoutBids);

  await bidder.page.goto(sold);
  await placeBid(bidder.page, 100);
  await expectHighestBid(bidder.page, 100);

  await page.goto(sold);
  await moveTo(page, 'Close', 'Closed');
  await expectWinner(page, bidder.user.name);
  await page.goto(unsold);
  await moveTo(page, 'Close', 'Closed');
  await bidder.context.close();

  saveBeforeState(CLOSED_BEFORE_CHANGE, state);
});
