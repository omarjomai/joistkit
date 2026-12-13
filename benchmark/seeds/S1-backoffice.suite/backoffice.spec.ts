// Seed suite of S1-backoffice (research R7, data-model SeedSnapshot): the behaviour every S1 start
// state keeps (T04, T05, T06, T08, T10). `bench validate-task` runs it on each of those start states,
// and the Codebase-condition seeds of Phase 4 must pass it too, so it is black-box like the
// acceptance checks: only the T01 contract vocabulary and the STACK.md account labels. Members,
// roles, invitations, "Activity" and "Activities" stay out, because T04, T05 and T06 lack them.
// The Phone tests pin what the T10 before/ spec relies on: "Phone" is optional free text, and the
// list and the detail page show what was saved.
import { expect, test, type Page } from '@playwright/test';
import { action, expectNotFound, field, newUser, signIn, signOut, signUp } from '../../tasks/_support/app.ts';
import { addVolunteer, fillVolunteer, openVolunteer, openVolunteers } from '../../tasks/_support/backoffice.ts';

/** Saves the open volunteer form and waits until the app has left it. */
async function save(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeHidden();
}

/** The row of the volunteers list that holds this name. */
const row = (page: Page, fullName: string) => page.getByRole('row').filter({ hasText: fullName });

/** Types in "Search" and submits it, for apps that search as you type and for apps that wait for Enter. */
async function search(page: Page, text: string): Promise<void> {
  await field(page, 'Search').fill(text);
  await field(page, 'Search').press('Enter');
}

test('S1 sign-up lands on an empty Volunteers list', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await expect(page.getByRole('heading', { name: 'Volunteers', exact: true })).toBeVisible();
  await expect(action(page, 'Add volunteer')).toBeVisible();
  const volunteerRows = page.getByRole('row').filter({ has: page.getByRole('link', { name: /\S/ }) });
  await expect(volunteerRows).toHaveCount(0);
  // Control: the same locator finds a volunteer once there is one.
  await addVolunteer(page, { fullName: 'Lina Haddad' });
  await openVolunteers(page);
  await expect(volunteerRows).toHaveCount(1);
});

test('S1 add a volunteer with every field; the list and the detail page show it', async ({ page }) => {
  await signUp(page, newUser('owner'));
  // addVolunteer saves, finds the name in the list and opens its detail page.
  await addVolunteer(page, { fullName: 'Karim Jaziri', email: 'karim.jaziri@example.test', phone: '0555 10 20 30', skills: 'First aid', status: 'Inactive' });
  for (const value of ['karim.jaziri@example.test', '0555 10 20 30', 'First aid']) await expect(page.getByText(value).first()).toBeVisible();
  await expect(page.getByText(/\bInactive\b/).first()).toBeVisible();
  await openVolunteers(page);
  await expect(page.getByText('Karim Jaziri', { exact: true })).toBeVisible();
});

test('S1 edit a volunteer; the list and the detail page follow', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await addVolunteer(page, { fullName: 'Rania Ferchichi', email: 'rania@example.test', phone: '0555 11 11 11', skills: 'Cooking', status: 'Inactive' });
  await action(page, 'Edit').first().click();
  await expect(field(page, 'Full name')).toHaveValue('Rania Ferchichi');
  await expect(field(page, 'Email')).toHaveValue('rania@example.test');
  await expect(field(page, 'Phone')).toHaveValue('0555 11 11 11');
  await expect(field(page, 'Skills')).toHaveValue('Cooking');
  await fillVolunteer(page, { fullName: 'Rania Ben Ali', email: 'rania.benali@example.test', phone: '0555 22 22 22', skills: 'Driving', status: 'Active' });
  await save(page);

  await openVolunteers(page);
  await expect(page.getByText('Rania Ben Ali', { exact: true })).toBeVisible();
  await expect(page.getByText('Rania Ferchichi', { exact: true })).toHaveCount(0);
  await openVolunteer(page, 'Rania Ben Ali');
  for (const value of ['rania.benali@example.test', '0555 22 22 22', 'Driving']) await expect(page.getByText(value).first()).toBeVisible();
  await expect(page.getByText(/\bActive\b/).first()).toBeVisible();
  for (const old of ['rania@example.test', '0555 11 11 11', 'Cooking', /\bInactive\b/]) await expect(page.getByText(old)).toHaveCount(0);
});

test('S1 delete a volunteer; the list drops it and its address shows Not found', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await addVolunteer(page, { fullName: 'Salma Trabelsi' });
  const detailUrl = await addVolunteer(page, { fullName: 'Hedi Karoui' });
  await action(page, 'Delete').first().click();
  await openVolunteers(page);
  await expect(page.getByText('Salma Trabelsi', { exact: true })).toBeVisible();
  await expect(page.getByText('Hedi Karoui', { exact: true })).toHaveCount(0);
  await page.goto(detailUrl);
  await expectNotFound(page);
});

test('S1 Search narrows the list to matching names', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await addVolunteer(page, { fullName: 'Amal Saidi' });
  await addVolunteer(page, { fullName: 'Youssef Mansour' });
  await openVolunteers(page);
  const amal = page.getByText('Amal Saidi', { exact: true });
  const youssef = page.getByText('Youssef Mansour', { exact: true });
  await expect(amal).toBeVisible();
  await expect(youssef).toBeVisible();

  // The hidden name is checked again after the visible one, so a list that is still loading cannot pass it.
  await search(page, 'Mansour');
  await expect(amal).toHaveCount(0);
  await expect(youssef).toBeVisible();
  await expect(amal).toHaveCount(0);

  await search(page, 'Amal');
  await expect(youssef).toHaveCount(0);
  await expect(amal).toBeVisible();
  await expect(youssef).toHaveCount(0);

  await search(page, '');
  await expect(amal).toBeVisible();
  await expect(youssef).toBeVisible();
});

test('S1 sign out, then sign in again: the data is kept', async ({ page }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  const detailUrl = await addVolunteer(page, { fullName: 'Mehdi Sassi', skills: 'Tutoring' });
  await signOut(page);
  // Signed out, the volunteer's address shows no data.
  await page.goto(detailUrl);
  await expect(action(page, 'Sign in').or(page.getByText('Not found', { exact: true })).first()).toBeVisible();
  await expect(page.getByText('Tutoring')).toHaveCount(0);

  await signIn(page, owner);
  await openVolunteer(page, 'Mehdi Sassi');
  await expect(page.getByText('Tutoring').first()).toBeVisible();
});

test('S1 another association gets Not found on a volunteer address', async ({ page, browser }) => {
  await signUp(page, newUser('owner'));
  const detailUrl = await addVolunteer(page, { fullName: 'Nour Belhaj', skills: 'Translation' });
  await action(page, 'Edit').first().click();
  await expect(field(page, 'Full name')).toHaveValue('Nour Belhaj');
  const editUrl = page.url();

  const context = await browser.newContext();
  try {
    const other = await context.newPage();
    await signUp(other, newUser('outsider'));
    await addVolunteer(other, { fullName: 'Walid Mejri' });
    await openVolunteers(other);
    await expect(other.getByText('Walid Mejri', { exact: true })).toBeVisible();
    await expect(other.getByText('Nour Belhaj', { exact: true })).toHaveCount(0);
    for (const url of [detailUrl, editUrl]) {
      await other.goto(url);
      await expectNotFound(other);
      await expect(other.getByText('Translation')).toHaveCount(0);
    }
  } finally {
    await context.close();
  }

  // Control: the owner opens the same address.
  await page.goto(detailUrl);
  await expect(page.getByText('Nour Belhaj').first()).toBeVisible();
  await expect(page.getByText('Translation').first()).toBeVisible();
});

test('S1 Phone may be left empty', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await addVolunteer(page, { fullName: 'Omar Zribi', phone: '', skills: 'Logistics' });
  await expect(page.getByText('Logistics').first()).toBeVisible();
  await openVolunteers(page);
  await expect(page.getByText('Omar Zribi', { exact: true })).toBeVisible();
  await expect(row(page, 'Omar Zribi')).toHaveCount(1);
});

test('S1 Phone keeps free text that is not a mobile number, and can be cleared', async ({ page }) => {
  await signUp(page, newUser('owner'));
  const detailUrl = await addVolunteer(page, { fullName: 'Yasmine Gharbi', phone: '12345' });
  await expect(page.getByText('12345').first()).toBeVisible();
  await openVolunteers(page);
  await expect(row(page, 'Yasmine Gharbi')).toContainText('12345');

  await page.goto(detailUrl);
  await action(page, 'Edit').first().click();
  await expect(field(page, 'Phone')).toHaveValue('12345');
  await fillVolunteer(page, { fullName: 'Yasmine Gharbi', phone: 'ask the office' });
  await save(page);
  await openVolunteers(page);
  await expect(row(page, 'Yasmine Gharbi')).toContainText('ask the office');
  await openVolunteer(page, 'Yasmine Gharbi');
  await expect(page.getByText('ask the office').first()).toBeVisible();

  await action(page, 'Edit').first().click();
  await expect(field(page, 'Phone')).toHaveValue('ask the office');
  await fillVolunteer(page, { fullName: 'Yasmine Gharbi', phone: '' });
  await save(page);
  await openVolunteers(page);
  await expect(page.getByText('Yasmine Gharbi', { exact: true })).toBeVisible();
  await expect(row(page, 'Yasmine Gharbi')).toHaveCount(1);
  await expect(row(page, 'Yasmine Gharbi')).not.toContainText('ask the office');
  await expect(row(page, 'Yasmine Gharbi')).not.toContainText('12345');
  await openVolunteer(page, 'Yasmine Gharbi');
  await expect(page.getByText('ask the office')).toHaveCount(0);
});
