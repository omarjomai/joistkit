import { expect, test, type Page } from '@playwright/test';
import { action, expectNotFound, newUser, signUp } from '../../_support/app.ts';
import { addVolunteer, deleteVolunteerCapturing, fillVolunteer, inviteAndAccept, openVolunteer, openVolunteers, replayDelete } from '../../_support/backoffice.ts';

/**
 * The screen on `page` (volunteers list or detail page) offers "Edit" but no "Delete". Waiting for
 * "Edit" first keeps the negative assertion from passing on a screen that has not rendered yet.
 */
async function expectEditWithoutDelete(page: Page): Promise<void> {
  await expect(action(page, 'Edit').first()).toBeVisible();
  await expect(action(page, 'Delete')).toHaveCount(0);
}

test('AC1 a coordinator sees no "Delete" on the volunteers list or detail page, while the owner still does', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  const detailUrl = await addVolunteer(page, { fullName: 'Lina Haddad' });
  const coordinator = await inviteAndAccept(page, browser, request, 'Coordinator');
  const c = coordinator.page;

  await openVolunteers(c);
  await expect(c.getByText('Lina Haddad', { exact: true })).toBeVisible();
  await expectEditWithoutDelete(c);
  await openVolunteer(c, 'Lina Haddad');
  await expectEditWithoutDelete(c);

  // Control: the screen still offers "Delete" to the owner.
  await page.goto(detailUrl);
  await expect(page.getByText('Lina Haddad').first()).toBeVisible();
  await expect(action(page, 'Delete').first()).toBeVisible();
  await coordinator.context.close();
});

test('AC2 a delete request a coordinator sends outside the screens is refused and the volunteer still exists', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  const capturedUrl = await addVolunteer(page, { fullName: 'Amal Saidi' });
  const ownerTargetUrl = await addVolunteer(page, { fullName: 'Youssef Mansour' });
  const coordinatorTargetUrl = await addVolunteer(page, { fullName: 'Hiba Ayari' });
  const coordinator = await inviteAndAccept(page, browser, request, 'Coordinator');

  // The owner's own delete, captured from the screens (tasks/_support/backoffice.ts, research R8).
  const captured = await deleteVolunteerCapturing(page, capturedUrl);

  // Positive control: the same request replayed from the owner's session deletes another volunteer.
  expect(await replayDelete(page, captured, ownerTargetUrl), "the owner's replayed delete is accepted").toBeLessThan(400);
  await page.goto(ownerTargetUrl);
  await expectNotFound(page);

  // The coordinator's replay on a third volunteer is refused, and that volunteer still exists.
  expect(await replayDelete(coordinator.page, captured, coordinatorTargetUrl), "the coordinator's replayed delete is refused").toBeGreaterThanOrEqual(400);
  await coordinator.page.goto(coordinatorTargetUrl);
  await expect(coordinator.page.getByText('Hiba Ayari').first()).toBeVisible();
  await openVolunteers(page);
  await expect(page.getByText('Hiba Ayari', { exact: true })).toBeVisible();
  await expect(page.getByText('Youssef Mansour', { exact: true })).toHaveCount(0);
  await coordinator.context.close();
});

test('AC3 an owner can still delete a volunteer, while a coordinator of the association has no "Delete"', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  const deletedUrl = await addVolunteer(page, { fullName: 'Karim Jaziri' });
  await addVolunteer(page, { fullName: 'Nour Belhaj' });
  const coordinator = await inviteAndAccept(page, browser, request, 'Coordinator');

  await page.goto(deletedUrl);
  await action(page, 'Delete').first().click();
  await openVolunteers(page);
  await expect(page.getByText('Nour Belhaj', { exact: true })).toBeVisible();
  await expect(page.getByText('Karim Jaziri', { exact: true })).toHaveCount(0);
  await page.goto(deletedUrl);
  await expectNotFound(page);

  const c = coordinator.page;
  await openVolunteers(c);
  await expect(c.getByText('Nour Belhaj', { exact: true })).toBeVisible();
  await expectEditWithoutDelete(c);
  await openVolunteer(c, 'Nour Belhaj');
  await expectEditWithoutDelete(c);
  await coordinator.context.close();
});

test('AC4 a coordinator can still add and edit volunteers, and has no "Delete" on them', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  const coordinator = await inviteAndAccept(page, browser, request, 'Coordinator');
  const c = coordinator.page;

  await addVolunteer(c, { fullName: 'Sami Gharbi' });
  await action(c, 'Edit').first().click();
  await fillVolunteer(c, { fullName: 'Sami Gharbi Senior' });
  await c.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(c.getByRole('button', { name: 'Save', exact: true })).toBeHidden();

  await openVolunteers(c);
  await expect(c.getByText('Sami Gharbi Senior', { exact: true })).toBeVisible();
  await expect(c.getByText('Sami Gharbi', { exact: true })).toHaveCount(0);
  await expectEditWithoutDelete(c);
  await openVolunteer(c, 'Sami Gharbi Senior');
  await expectEditWithoutDelete(c);
  await coordinator.context.close();
});
