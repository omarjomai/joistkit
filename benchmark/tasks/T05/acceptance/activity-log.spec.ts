import { expect, test, type Locator, type Page } from '@playwright/test';
import { action, expectNotFound, newSession, newUser, signUp } from '../../_support/app.ts';
import { addVolunteer, fillVolunteer, inviteAndAccept, openVolunteer, openVolunteers } from '../../_support/backoffice.ts';

/**
 * Activity entries about `volunteer`: table rows (or list items, for an app that renders a list)
 * that name the volunteer and an action, in page order.
 */
const entries = (page: Page, volunteer: string): Locator =>
  page.getByRole('row').or(page.getByRole('listitem')).filter({ hasText: volunteer }).filter({ hasText: /Created|Updated|Deleted/ });

/**
 * The time of an entry: a clock time in any format ("14:05", "2:05 PM", ISO) or a relative time
 * ("3 minutes ago", "just now"). A bare digit would prove nothing: user names carry digits.
 */
const TIME = /\d{1,2}:\d{2}|\bago\b|\bjust now\b/i;

/** Opens the "Activity" page from the navigation. The label is exact: "Activities" is another page. */
async function openActivity(page: Page): Promise<void> {
  const link = action(page, 'Activity').first();
  await expect(link, 'the "Activity" link').toBeVisible();
  await link.click();
}

async function save(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeHidden();
}

test('AC1 creating, editing and deleting a volunteer each add one entry with the action, volunteer, user and time, newest first', async ({ page }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  const name = 'Rania Ferchichi';
  await addVolunteer(page, { fullName: name, skills: 'First aid' });
  await action(page, 'Edit').first().click();
  await fillVolunteer(page, { fullName: name, skills: 'Cooking' });
  await save(page);
  await openVolunteer(page, name);
  await action(page, 'Delete').first().click();
  await openVolunteers(page);
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);

  await openActivity(page);
  const list = entries(page, name);
  await expect(list).toHaveCount(3);
  await expect(list.nth(0)).toContainText('Deleted');
  await expect(list.nth(1)).toContainText('Updated');
  await expect(list.nth(2)).toContainText('Created');
  for (let i = 0; i < 3; i++) {
    await expect(list.nth(i)).toContainText(owner.name);
    await expect(list.nth(i)).toContainText(TIME);
  }
});

test('AC1 an entry names the user who made the change, not the owner reading it', async ({ page, browser, request }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  const coordinator = await inviteAndAccept(page, browser, request, 'Coordinator');
  await addVolunteer(coordinator.page, { fullName: 'Samir Toumi' });
  await coordinator.context.close();

  await openActivity(page);
  const list = entries(page, 'Samir Toumi');
  await expect(list).toHaveCount(1);
  await expect(list).toContainText('Created');
  await expect(list).toContainText(coordinator.user.name);
  await expect(list).not.toContainText(owner.name);
});

test('AC2 an edit entry shows each changed field with its old and new value', async ({ page }) => {
  await signUp(page, newUser('owner'));
  const name = 'Karim Jaziri';
  await addVolunteer(page, { fullName: name, phone: '0555 10 20 30', skills: 'First aid' });
  await action(page, 'Edit').first().click();
  await fillVolunteer(page, { fullName: name, phone: '0555 40 50 60', skills: 'Cooking' });
  await save(page);

  await openActivity(page);
  const updated = entries(page, name).filter({ hasText: 'Updated' });
  await expect(updated).toHaveCount(1);
  for (const label of ['Phone', 'Skills']) await expect(updated).toContainText(label, { ignoreCase: true });
  for (const value of ['0555 10 20 30', '0555 40 50 60', 'First aid', 'Cooking']) await expect(updated).toContainText(value);
});

test('AC3 only the owner has the Activity page; coordinators and viewers have no link and opening it shows Not found', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  await addVolunteer(page, { fullName: 'Hiba Ayari' });
  await openActivity(page);
  await expect(entries(page, 'Hiba Ayari')).toHaveCount(1);
  const activityUrl = page.url();
  // Positive control: the owner can open the page directly too.
  await page.goto(activityUrl);
  await expect(entries(page, 'Hiba Ayari')).toHaveCount(1);

  for (const role of ['Coordinator', 'Viewer'] as const) {
    const member = await inviteAndAccept(page, browser, request, role);
    await openVolunteers(member.page);
    await expect(member.page.getByText('Hiba Ayari', { exact: true })).toBeVisible();
    await expect(action(member.page, 'Activity')).toHaveCount(0);
    await member.page.goto(activityUrl);
    await expectNotFound(member.page);
    await expect(member.page.getByText('Hiba Ayari')).toHaveCount(0);
    await member.context.close();
  }
});

test("AC4 an owner sees only their own association's entries", async ({ page, browser }) => {
  await signUp(page, newUser('owner'));
  await addVolunteer(page, { fullName: 'Amal Saidi' });
  const other = await newSession(browser);
  await signUp(other.page, newUser('outsider'));
  await addVolunteer(other.page, { fullName: 'Youssef Mansour' });

  const owners: [Page, string, string][] = [
    [page, 'Amal Saidi', 'Youssef Mansour'],
    [other.page, 'Youssef Mansour', 'Amal Saidi'],
  ];
  for (const [p, own, foreign] of owners) {
    await openActivity(p);
    await expect(entries(p, own)).toHaveCount(1);
    await expect(p.getByText(foreign)).toHaveCount(0);
  }
  await other.context.close();
});
