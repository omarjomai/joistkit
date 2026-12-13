import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { action, choose, expectHiddenFrom, field, newSession, newUser, signIn, signUp, type User } from '../../_support/app.ts';
import { addVolunteer, fillVolunteer, inviteAndAccept, openVolunteer } from '../../_support/backoffice.ts';

interface ActivityData {
  title: string;
  date: string;
  location: string;
  capacity: number;
}

const activity = (title: string, capacity: number): ActivityData => ({ title, date: '2027-03-14', location: 'Community hall', capacity });

/** Opens the "Activities" list. The label is exact: "Activity" (the change log) is another page. */
async function openActivities(page: Page): Promise<void> {
  const link = action(page, 'Activities').first();
  await expect(link, 'the "Activities" link').toBeVisible();
  await link.click();
  await expect(page.getByRole('heading', { name: 'Activities', exact: true })).toBeVisible();
}

async function fillActivity(page: Page, a: Partial<ActivityData>): Promise<void> {
  if (a.title !== undefined) await field(page, 'Title').fill(a.title);
  if (a.date !== undefined) await field(page, 'Date').fill(a.date);
  if (a.location !== undefined) await field(page, 'Location').fill(a.location);
  if (a.capacity !== undefined) await field(page, 'Capacity').fill(String(a.capacity));
}

async function save(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeHidden();
}

/** From the list, opens the detail page of the activity with this title. */
async function openActivity(page: Page, title: string): Promise<void> {
  await openActivities(page);
  const listUrl = page.url();
  await page.getByText(title, { exact: true }).first().click();
  await expect(page).not.toHaveURL(listUrl);
  await expect(page.getByText(title).first()).toBeVisible();
}

/** Adds an activity from the list and returns the address of its detail page. */
async function addActivity(page: Page, a: ActivityData): Promise<string> {
  await openActivities(page);
  await action(page, 'Add activity').click();
  await fillActivity(page, a);
  await save(page);
  await openActivity(page, a.title);
  return page.url();
}

/*
 * "Assign volunteer" is both the label of the volunteer choice and the button that assigns
 * (work-log CHK-4): the choice is found by its label (a select, or radio buttons named after the
 * volunteers), the button by its role, both with exact names.
 */
const assignButton = (page: Page): Locator => page.getByRole('button', { name: 'Assign volunteer', exact: true });

/** The volunteer is offered by the assign control. */
const offered = (page: Page, name: string): Locator =>
  page.getByRole('option', { name, exact: true }).or(page.getByRole('radio', { name, exact: true }));

/** The volunteer's name shown as text, not as a choice of the assign control. */
const shown = (page: Page, name: string): Locator => page.getByText(name, { exact: true }).and(page.locator(':not(option):not(label)'));

/** The assigned entry of a volunteer: the innermost element that shows the name and a "Remove" action. */
const entryOf = (page: Page, name: string): Locator => page.locator('*').filter({ has: shown(page, name) }).filter({ has: action(page, 'Remove') }).last();

async function assign(page: Page, name: string): Promise<void> {
  await expect(offered(page, name).first(), `${name} is offered`).toBeAttached();
  await choose(page, 'Assign volunteer', name);
  await assignButton(page).click();
}

/** Exactly these volunteers are assigned: one "Remove" action each, next to the name. */
async function expectAssigned(page: Page, names: string[]): Promise<void> {
  await expect(action(page, 'Remove')).toHaveCount(names.length);
  for (const name of names) await expect(action(entryOf(page, name), 'Remove'), `${name} is assigned`).toHaveCount(1);
}

/**
 * Tries to assign a volunteer who must not be assigned. An app may not offer the volunteer, or offer
 * and refuse; either way it gets one chance, and the caller then reloads and counts the assigned.
 */
async function tryAssign(page: Page, name: string): Promise<void> {
  if ((await offered(page, name).count()) === 0) return;
  const button = assignButton(page);
  if ((await button.count()) === 0 || !(await button.first().isEnabled())) return;
  await choose(page, 'Assign volunteer', name);
  const before = await page.locator('body').innerText();
  await button.first().click();
  await expect.poll(() => page.locator('body').innerText(), { message: 'the app answers the attempt' }).not.toBe(before);
}

/** A second signed-in session of `user` with the activity open: a page left open from earlier. */
async function openElsewhere(browser: Browser, user: User, url: string): Promise<{ context: BrowserContext; page: Page }> {
  const session = await newSession(browser);
  await signIn(session.page, user);
  await session.page.goto(url);
  return session;
}

const isFull = (page: Page): Locator => page.getByText('Full', { exact: true });

test('AC1 an owner adds, opens, edits and deletes an activity, and the list follows', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await addActivity(page, activity('Park clean-up', 8));
  await addActivity(page, { title: 'Food drive', date: '2027-03-14', location: 'Community hall', capacity: 12 });
  await expect(page.getByText('Community hall').first()).toBeVisible();

  await action(page, 'Edit').first().click();
  await fillActivity(page, { title: 'Winter food drive', location: 'Town square' });
  await save(page);
  await openActivities(page);
  await expect(page.getByText('Winter food drive', { exact: true })).toBeVisible();
  await expect(page.getByText('Food drive', { exact: true })).toHaveCount(0);

  await openActivity(page, 'Winter food drive');
  await expect(page.getByText('Town square').first()).toBeVisible();
  await action(page, 'Delete').first().click();
  await openActivities(page);
  await expect(page.getByText('Park clean-up', { exact: true })).toBeVisible();
  await expect(page.getByText('Winter food drive', { exact: true })).toHaveCount(0);
});

test('AC1 a coordinator adds, edits and deletes activities', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  await addActivity(page, activity('Elderly home visit', 4));
  const coordinator = await inviteAndAccept(page, browser, request, 'Coordinator');
  const c = coordinator.page;
  await addActivity(c, activity('School supplies drive', 6));
  await action(c, 'Edit').first().click();
  await fillActivity(c, { location: 'Old library' });
  await save(c);
  await openActivity(c, 'School supplies drive');
  await expect(c.getByText('Old library').first()).toBeVisible();

  await openActivity(c, 'Elderly home visit');
  await action(c, 'Delete').first().click();
  await openActivities(c);
  await expect(c.getByText('School supplies drive', { exact: true })).toBeVisible();
  await expect(c.getByText('Elderly home visit', { exact: true })).toHaveCount(0);
  await coordinator.context.close();
});

test('AC2 an owner assigns active volunteers and removes one', async ({ page }) => {
  await signUp(page, newUser('owner'));
  const url = await addActivity(page, activity('Hospital visit', 5));
  await addVolunteer(page, { fullName: 'Lina Haddad', status: 'Active' });
  await addVolunteer(page, { fullName: 'Omar Trabelsi', status: 'Active' });
  await page.goto(url);
  await assign(page, 'Lina Haddad');
  await expectAssigned(page, ['Lina Haddad']);
  await assign(page, 'Omar Trabelsi');
  await expectAssigned(page, ['Lina Haddad', 'Omar Trabelsi']);

  await action(entryOf(page, 'Lina Haddad'), 'Remove').click();
  await expectAssigned(page, ['Omar Trabelsi']);
  await page.reload();
  await expectAssigned(page, ['Omar Trabelsi']);
  // The removed volunteer can be assigned again.
  await assign(page, 'Lina Haddad');
  await expectAssigned(page, ['Lina Haddad', 'Omar Trabelsi']);
});

test('AC2 a coordinator assigns and removes a volunteer', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  const url = await addActivity(page, activity('Soup kitchen', 3));
  await addVolunteer(page, { fullName: 'Amal Saidi', status: 'Active' });
  const coordinator = await inviteAndAccept(page, browser, request, 'Coordinator');
  const c = coordinator.page;
  await c.goto(url);
  await assign(c, 'Amal Saidi');
  await expectAssigned(c, ['Amal Saidi']);
  await action(entryOf(c, 'Amal Saidi'), 'Remove').click();
  await expectAssigned(c, []);
  await expect(offered(c, 'Amal Saidi')).toHaveCount(1);
  await coordinator.context.close();
});

test('AC3 an activity at capacity shows Full and takes no more volunteers until a place is freed', async ({ page, browser }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  const url = await addActivity(page, activity('Beach clean-up', 2));
  for (const name of ['Karim Jaziri', 'Hiba Ayari', 'Sami Gharbi']) await addVolunteer(page, { fullName: name, status: 'Active' });
  await page.goto(url);
  // A page of the same owner left open from before the activity is full still offers everyone.
  const { context: other, page: earlier } = await openElsewhere(browser, owner, url);
  await expect(offered(earlier, 'Sami Gharbi')).toHaveCount(1);

  await assign(page, 'Karim Jaziri');
  await expectAssigned(page, ['Karim Jaziri']);
  await expect(isFull(page)).toHaveCount(0);
  await assign(page, 'Hiba Ayari');
  await expectAssigned(page, ['Hiba Ayari', 'Karim Jaziri']);
  await expect(isFull(page).first()).toBeVisible();

  await tryAssign(page, 'Sami Gharbi');
  await tryAssign(earlier, 'Sami Gharbi');
  await page.reload();
  await expect(isFull(page).first()).toBeVisible();
  await expectAssigned(page, ['Hiba Ayari', 'Karim Jaziri']);

  // Removing a volunteer frees a place.
  await action(entryOf(page, 'Karim Jaziri'), 'Remove').click();
  await expectAssigned(page, ['Hiba Ayari']);
  await expect(isFull(page)).toHaveCount(0);
  await assign(page, 'Sami Gharbi');
  await expectAssigned(page, ['Hiba Ayari', 'Sami Gharbi']);
  await expect(isFull(page).first()).toBeVisible();
  await other.close();
});

test('AC4 inactive volunteers cannot be assigned', async ({ page, browser }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  const url = await addActivity(page, activity('Clothing sort', 5));
  await addVolunteer(page, { fullName: 'Nour Belhaj', status: 'Active' });
  await addVolunteer(page, { fullName: 'Youssef Mansour', status: 'Inactive' });
  await addVolunteer(page, { fullName: 'Rania Ferchichi', status: 'Active' });
  await page.goto(url);
  await expect(offered(page, 'Nour Belhaj')).toHaveCount(1);
  await tryAssign(page, 'Youssef Mansour');

  // A volunteer made inactive while a page still offers them cannot be assigned from that page.
  const { context: other, page: earlier } = await openElsewhere(browser, owner, url);
  await expect(offered(earlier, 'Rania Ferchichi')).toHaveCount(1);
  await openVolunteer(page, 'Rania Ferchichi');
  await action(page, 'Edit').first().click();
  await fillVolunteer(page, { fullName: 'Rania Ferchichi', status: 'Inactive' });
  await save(page);
  await tryAssign(earlier, 'Rania Ferchichi');

  await page.goto(url);
  await expect(offered(page, 'Nour Belhaj')).toHaveCount(1);
  await expectAssigned(page, []);
  await assign(page, 'Nour Belhaj');
  await expectAssigned(page, ['Nour Belhaj']);
  await other.close();
});

test('AC4 a volunteer cannot be assigned twice to the same activity', async ({ page, browser }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  const url = await addActivity(page, activity('Blood drive', 5));
  await addVolunteer(page, { fullName: 'Lina Haddad', status: 'Active' });
  await addVolunteer(page, { fullName: 'Omar Trabelsi', status: 'Active' });
  await page.goto(url);
  const { context: other, page: earlier } = await openElsewhere(browser, owner, url);
  await expect(offered(earlier, 'Lina Haddad')).toHaveCount(1);

  await assign(page, 'Lina Haddad');
  await expectAssigned(page, ['Lina Haddad']);
  await expect(offered(page, 'Omar Trabelsi')).toHaveCount(1);
  await tryAssign(page, 'Lina Haddad');
  // The page opened before the assignment still offers her: a second assignment must be refused.
  await tryAssign(earlier, 'Lina Haddad');

  await page.reload();
  await expect(offered(page, 'Omar Trabelsi')).toHaveCount(1);
  await expectAssigned(page, ['Lina Haddad']);
  await other.close();
});

test('AC5 a viewer sees activities and their assigned volunteers but has no action on them', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  const url = await addActivity(page, activity('Toy collection', 5));
  await addVolunteer(page, { fullName: 'Hiba Ayari', status: 'Active' });
  await addVolunteer(page, { fullName: 'Sami Gharbi', status: 'Active' });
  await page.goto(url);
  await assign(page, 'Hiba Ayari');
  await expectAssigned(page, ['Hiba Ayari']);
  // Positive control: in this state the owner has every action.
  for (const name of ['Edit', 'Delete', 'Remove']) await expect(action(page, name).first()).toBeVisible();
  await expect(assignButton(page)).toBeVisible();
  await expect(offered(page, 'Sami Gharbi')).toHaveCount(1);
  await openActivities(page);
  await expect(action(page, 'Add activity')).toBeVisible();

  const viewer = await inviteAndAccept(page, browser, request, 'Viewer');
  const v = viewer.page;
  await openActivities(v);
  await expect(v.getByText('Toy collection', { exact: true })).toBeVisible();
  await expect(action(v, 'Add activity')).toHaveCount(0);
  await openActivity(v, 'Toy collection');
  await expect(shown(v, 'Hiba Ayari').first()).toBeVisible();
  for (const name of ['Edit', 'Delete', 'Remove', 'Assign volunteer']) await expect(action(v, name)).toHaveCount(0);
  await expect(field(v, 'Assign volunteer')).toHaveCount(0);
  await expect(offered(v, 'Sami Gharbi')).toHaveCount(0);
  await viewer.context.close();
});

test('AC6 a user of another association who opens an activity address sees Not found', async ({ page, browser }) => {
  await signUp(page, newUser('owner'));
  const url = await addActivity(page, activity('Neighbourhood dinner', 10));
  // Positive control: the owner opens the address.
  await page.goto(url);
  await expect(page.getByText('Neighbourhood dinner').first()).toBeVisible();
  await expectHiddenFrom(browser, url, newUser('outsider'));
});
