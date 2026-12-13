// Records saved before the change (research R8): ../before/closed-auctions.spec.ts closed them on the
// start state, then the candidate was built on the same database.
import { test } from '@playwright/test';
import { signIn } from '../../_support/app.ts';
import { expectStatus, expectWinner, moveTo, openAuction } from '../../_support/auctions.ts';
import { loadBeforeState } from '../../_support/before.ts';
import { CLOSED_BEFORE_CHANGE, type ClosedBeforeChange } from '../before/state.ts';

test('AC3 auctions closed before the change show Awaiting payment with a winner and stay Closed without bids', async ({ page }) => {
  const before = loadBeforeState<ClosedBeforeChange>(CLOSED_BEFORE_CHANGE);
  await signIn(page, before.owner);

  await openAuction(page, before.withWinner);
  await expectStatus(page, 'Awaiting payment');
  await expectWinner(page, before.winnerName);

  await openAuction(page, before.withoutBids);
  await expectStatus(page, 'Closed');

  // They follow the new rule: the Owner can record the payment of the one with a winner.
  await openAuction(page, before.withWinner);
  await moveTo(page, 'Mark as paid', 'Paid');
});
