import { expect, test } from '@playwright/test';
import { action, expectHiddenFrom, expectNotFound, field, newUser, signUp } from '../../_support/app.ts';
import { addVolunteer, fillVolunteer, inviteAndAccept, openVolunteer, openVolunteers } from '../../_support/backoffice.ts';

test('AC1 sign-up creates an association whose owner lands on an empty volunteers list', async ({ page }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  await expect(page.getByRole('heading', { name: 'Volunteers', exact: true })).toBeVisible();
  await expect(page.getByRole('row').filter({ has: page.getByRole('link', { name: /\S/ }) })).toHaveCount(0);
  await action(page, 'Members').first().click();
  await expect(page.getByRole('row').filter({ hasText: owner.name })).toContainText('Owner');
});

test('AC2 an invited coordinator joins the same association and sees its volunteers', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  await addVolunteer(page, { fullName: 'Lina Haddad' });
  const coordinator = await inviteAndAccept(page, browser, request, 'Coordinator');
  await openVolunteers(coordinator.page);
  await expect(coordinator.page.getByText('Lina Haddad', { exact: true })).toBeVisible();
  await coordinator.context.close();
});

test('AC3 an owner adds, opens, edits and deletes a volunteer, and the list follows', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await addVolunteer(page, { fullName: 'Karim Jaziri', email: 'karim@example.test', phone: '0555 10 20 30', skills: 'First aid', status: 'Active' });
  await expect(page.getByText('First aid').first()).toBeVisible();
  await expect(page.getByText('0555 10 20 30').first()).toBeVisible();

  await action(page, 'Edit').first().click();
  await fillVolunteer(page, { fullName: 'Karim Jaziri Senior', status: 'Inactive' });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await openVolunteers(page);
  await expect(page.getByText('Karim Jaziri Senior', { exact: true })).toBeVisible();
  await expect(page.getByText('Karim Jaziri', { exact: true })).toHaveCount(0);

  await openVolunteer(page, 'Karim Jaziri Senior');
  await action(page, 'Delete').first().click();
  await openVolunteers(page);
  await expect(page.getByText('Karim Jaziri Senior', { exact: true })).toHaveCount(0);
});

test('AC3 a coordinator can add and edit volunteers', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  const coordinator = await inviteAndAccept(page, browser, request, 'Coordinator');
  await addVolunteer(coordinator.page, { fullName: 'Sami Gharbi', phone: '0555 00 00 01' });
  await action(coordinator.page, 'Edit').first().click();
  await fillVolunteer(coordinator.page, { fullName: 'Sami Gharbi', phone: '0555 00 00 02' });
  await coordinator.page.getByRole('button', { name: 'Save', exact: true }).click();
  await openVolunteer(coordinator.page, 'Sami Gharbi');
  await expect(coordinator.page.getByText('0555 00 00 02').first()).toBeVisible();
  await coordinator.context.close();
});

test('AC4 search narrows the list to matching names', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await addVolunteer(page, { fullName: 'Amal Saidi' });
  await addVolunteer(page, { fullName: 'Youssef Mansour' });
  await openVolunteers(page);
  await field(page, 'Search').fill('amal');
  await field(page, 'Search').press('Enter');
  await expect(page.getByText('Amal Saidi', { exact: true })).toBeVisible();
  await expect(page.getByText('Youssef Mansour', { exact: true })).toHaveCount(0);
});

test('AC5 a viewer can read but not change volunteers', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  await openVolunteers(page);
  await action(page, 'Add volunteer').click();
  const addUrl = page.url();
  const detailUrl = await addVolunteer(page, { fullName: 'Hiba Ayari', skills: 'Cooking' });
  await action(page, 'Edit').first().click();
  const editUrl = page.url();

  const viewer = await inviteAndAccept(page, browser, request, 'Viewer');
  const v = viewer.page;
  await openVolunteers(v);
  await expect(v.getByText('Hiba Ayari', { exact: true })).toBeVisible();
  await expect(action(v, 'Add volunteer')).toHaveCount(0);
  await expect(action(v, 'Edit')).toHaveCount(0);
  await expect(action(v, 'Delete')).toHaveCount(0);
  await v.goto(detailUrl);
  await expect(v.getByText('Cooking').first()).toBeVisible();
  await expect(action(v, 'Edit')).toHaveCount(0);
  await expect(action(v, 'Delete')).toHaveCount(0);
  await v.goto(addUrl);
  await expectNotFound(v);
  await v.goto(editUrl);
  await expectNotFound(v);
  await viewer.context.close();
});

test('AC6 another association cannot open a volunteer', async ({ page, browser }) => {
  await signUp(page, newUser('owner'));
  const detailUrl = await addVolunteer(page, { fullName: 'Nour Belhaj' });
  await expectHiddenFrom(browser, detailUrl, newUser('outsider'));
});

test('AC7 the owner sees every change newest first; coordinators and viewers have no activity page', async ({ page, browser, request }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  await addVolunteer(page, { fullName: 'Rania Ferchichi', phone: '0555 11 11 11' });
  await action(page, 'Edit').first().click();
  await fillVolunteer(page, { fullName: 'Rania Ferchichi', phone: '0555 22 22 22' });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await openVolunteer(page, 'Rania Ferchichi');
  await action(page, 'Delete').first().click();
  await openVolunteers(page);

  await action(page, 'Activity').first().click();
  const activityUrl = page.url();
  const entries = page.getByRole('row').filter({ hasText: 'Rania Ferchichi' });
  await expect(entries).toHaveCount(3);
  await expect(entries.nth(0)).toContainText('Deleted');
  await expect(entries.nth(1)).toContainText('Updated');
  await expect(entries.nth(2)).toContainText('Created');
  for (let i = 0; i < 3; i++) {
    await expect(entries.nth(i)).toContainText(owner.name);
    await expect(entries.nth(i)).toContainText(/\d/);
  }

  for (const role of ['Coordinator', 'Viewer'] as const) {
    const member = await inviteAndAccept(page, browser, request, role);
    await expect(action(member.page, 'Activity')).toHaveCount(0);
    await member.page.goto(activityUrl);
    await expectNotFound(member.page);
    await member.context.close();
  }
});
