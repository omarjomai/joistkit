import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import { action, appLinkIn, choose, expectNotFound, expectSignedIn, field, latestEmailTo, newSession, newUser, signIn, signOut, signUp, type User } from '../../_support/app.ts';
import { addVolunteer, inviteAndAccept, openVolunteers } from '../../_support/backoffice.ts';

type Role = 'Coordinator' | 'Viewer';

/** Rows (or list items, for an app that renders a list) that mention `text`; the outermost comes first. */
const entry = (page: Page, text: string): Locator => page.getByRole('row').or(page.getByRole('listitem')).filter({ hasText: text });

const acceptButton = (page: Page): Locator => page.getByRole('button', { name: 'Accept invitation', exact: true });

/** Opens the Members page afresh (through another page), so it shows the latest members and invitations. */
async function openMembers(page: Page): Promise<void> {
  await openVolunteers(page);
  await action(page, 'Members').first().click();
  await expect(page.getByRole('heading', { name: 'Members', exact: true })).toBeVisible();
}

/** The owner on `page` invites `email` with `role`; returns the app link from the invitation email. */
async function invite(page: Page, request: APIRequestContext, email: string, role: Role): Promise<string> {
  await action(page, 'Members').first().click();
  const inviteMember = action(page, 'Invite member');
  await expect(inviteMember, 'the owner has an "Invite member" action').toBeVisible();
  await inviteMember.click();
  await field(page, 'Email').fill(email);
  await choose(page, 'Role', role);
  await page.getByRole('button', { name: 'Send invitation', exact: true }).click();
  const mail = await latestEmailTo(request, email);
  return appLinkIn(`${mail.text}\n${mail.html}`);
}

/** Follows `link` in a new signed-out session and accepts the invitation as `user`. */
async function accept(browser: Browser, link: string, user: User): Promise<void> {
  const { context, page } = await newSession(browser);
  try {
    await page.goto(link);
    await field(page, 'Name').fill(user.name);
    await field(page, 'Password').fill(user.password);
    await acceptButton(page).click();
    await expectSignedIn(page);
  } finally {
    await context.close();
  }
}

test('AC1 an owner invites an address as Coordinator or as Viewer, and each invitee receives an email with a link', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  for (const role of ['Coordinator', 'Viewer'] as const) {
    const invitee = newUser(role.toLowerCase());
    const link = await invite(page, request, invitee.email, role);
    // The emailed link is the invitation: it offers "Accept invitation".
    const { context, page: linkPage } = await newSession(browser);
    await linkPage.goto(link);
    await expect(acceptButton(linkPage)).toBeVisible();
    await context.close();
  }
});

test('AC2 accepting with a name and password makes the invitee a member of the same association with the chosen role', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  await addVolunteer(page, { fullName: 'Leila Bouzid' });
  for (const role of ['Coordinator', 'Viewer'] as const) {
    const member = await inviteAndAccept(page, browser, request, role);
    // Same association: the member sees the owner's volunteer, and the owner's Members page lists
    // the member with the chosen role.
    await openVolunteers(member.page);
    await expect(member.page.getByText('Leila Bouzid', { exact: true })).toBeVisible();
    await openMembers(page);
    await expect(entry(page, member.user.name).first()).toContainText(role);
    // The chosen password signs the member in again.
    await signOut(member.page);
    await signIn(member.page, member.user);
    await member.context.close();
  }
});

test('AC3 the Members page lists a pending invitation as Pending, and after Revoke its link shows Invitation expired', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  const invitee = newUser('coordinator');
  const link = await invite(page, request, invitee.email, 'Coordinator');
  // Before the revoke, the link offers the invitation (positive control for the expired screen).
  const { context, page: linkPage } = await newSession(browser);
  await linkPage.goto(link);
  await expect(acceptButton(linkPage)).toBeVisible();

  await openMembers(page);
  const pending = entry(page, invitee.email).first();
  await expect(pending).toContainText('Pending');
  await action(pending, 'Revoke').click();
  await expect(entry(page, invitee.email).filter({ hasText: 'Pending' })).toHaveCount(0);

  await expect(async () => {
    await linkPage.goto(link);
    await expectNotFound(linkPage, 'Invitation expired');
  }).toPass({ timeout: 15_000 });
  await expect(acceptButton(linkPage)).toHaveCount(0);
  await context.close();
});

test('AC4 an invitation link that was already used shows Invitation expired', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  const invitee = newUser('viewer');
  const link = await invite(page, request, invitee.email, 'Viewer');
  await accept(browser, link, invitee);

  const { context, page: again } = await newSession(browser);
  await again.goto(link);
  await expectNotFound(again, 'Invitation expired');
  await expect(acceptButton(again)).toHaveCount(0);
  await context.close();
});

test('AC5 coordinators and viewers have no Invite member action', async ({ page, browser, request }) => {
  await signUp(page, newUser('owner'));
  await action(page, 'Members').first().click();
  await expect(action(page, 'Invite member'), 'the owner has the action (positive control)').toBeVisible();
  for (const role of ['Coordinator', 'Viewer'] as const) {
    const member = await inviteAndAccept(page, browser, request, role);
    await openMembers(member.page);
    // The page has rendered: it lists the member with the role.
    await expect(entry(member.page, member.user.name).first()).toContainText(role);
    await expect(action(member.page, 'Invite member')).toHaveCount(0);
    await member.context.close();
  }
});
