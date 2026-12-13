import { expect, test, type Page } from '@playwright/test';
import { action, expectHiddenFrom, expectNotFound, newUser, signIn, signUp } from '../../_support/app.ts';
import {
  AR,
  ARABIC_WORDS,
  ENGLISH_WORDS,
  addCandidate,
  applyFilters,
  bulkAction,
  candidate,
  chooseLanguage,
  clearFilters,
  entry,
  expectDirection,
  expectListStatus,
  expectNoneOf,
  expectNotSelectable,
  expectSelectable,
  expectStatus,
  fillCandidate,
  hire,
  openCandidate,
  openCandidates,
  saveCandidate,
  search,
  selectCandidates,
  signOutAndIn,
  skippedMessage,
  unselectCandidates,
} from '../../_support/catalog.ts';

const shown = (page: Page, name: string) => page.getByText(name, { exact: true });

test('AC1 after sign-up a user adds a candidate, who is Available and appears in the Candidates list', async ({ page }) => {
  await signUp(page, newUser('owner'));
  const grace = candidate('Grace Wanjiru', { nationality: 'Ethiopian', age: 34, yearsOfExperience: 7, languages: ['Amharic', 'Arabic'], monthlySalary: 650 });
  await openCandidates(page);
  await action(page, 'Add candidate').first().click();
  await fillCandidate(page, grace);
  await saveCandidate(page);

  await openCandidates(page);
  await expect(entry(page, grace.fullName)).toBeVisible();
  await expectListStatus(page, grace.fullName, 'Available');
  await page.reload();
  await expectListStatus(page, grace.fullName, 'Available');

  // The details entered are kept with the candidate: shown in its list entry or on its own page.
  const listed = await entry(page, grace.fullName).innerText();
  await openCandidate(page, grace.fullName);
  const shownSomewhere = async () => `${listed}\n${await page.locator('body').innerText()}`;
  for (const text of [/Ethiopian/, /(?<!\d)34(?!\d)/, /(?<!\d)7(?!\d)/, /Amharic/, /(?<!\d)650(?!\d)/]) await expect.poll(shownSomewhere).toMatch(text);
});

test('AC2 search narrows the list to candidates whose name contains the typed text', async ({ page }) => {
  await signUp(page, newUser('owner'));
  for (const name of ['Grace Wanjiru', 'Joy Wanjiku', 'Ana Reyes']) await addCandidate(page, candidate(name));
  await openCandidates(page);
  for (const name of ['Grace Wanjiru', 'Joy Wanjiku', 'Ana Reyes']) await expect(shown(page, name)).toBeVisible();

  await search(page, 'Wanji');
  await expect(shown(page, 'Ana Reyes')).toHaveCount(0);
  await expect(shown(page, 'Grace Wanjiru')).toBeVisible();
  await expect(shown(page, 'Joy Wanjiku')).toBeVisible();

  await search(page, 'anjik');
  await expect(shown(page, 'Grace Wanjiru')).toHaveCount(0);
  await expect(shown(page, 'Joy Wanjiku')).toBeVisible();
});

test('AC3 Nationality, minimum Years of experience and Status filters combine; Clear filters shows every candidate again', async ({ page }) => {
  await signUp(page, newUser('owner'));
  const all = [
    candidate('Amina Odhiambo', { nationality: 'Kenyan', yearsOfExperience: 6 }), // matches every filter
    candidate('Halima Chebet', { nationality: 'Kenyan', yearsOfExperience: 5 }), // exactly the minimum
    candidate('Faith Muthoni', { nationality: 'Kenyan', yearsOfExperience: 2 }), // too few years
    candidate('Rosa Dizon', { nationality: 'Filipino', yearsOfExperience: 9 }), // other nationality
    candidate('Esther Atieno', { nationality: 'Kenyan', yearsOfExperience: 8 }), // hired below
  ];
  for (const c of all) await addCandidate(page, c);
  await hire(page); // on the page of the last one added
  await openCandidates(page);
  for (const c of all) await expect(shown(page, c.fullName)).toBeVisible();

  await applyFilters(page, { nationality: 'Kenyan' });
  await expect(shown(page, 'Rosa Dizon')).toHaveCount(0);
  for (const name of ['Amina Odhiambo', 'Halima Chebet', 'Faith Muthoni', 'Esther Atieno']) await expect(shown(page, name)).toBeVisible();

  await applyFilters(page, { nationality: 'Kenyan', minYears: 5, status: 'Available' });
  for (const name of ['Faith Muthoni', 'Rosa Dizon', 'Esther Atieno']) await expect(shown(page, name)).toHaveCount(0);
  for (const name of ['Amina Odhiambo', 'Halima Chebet']) await expect(shown(page, name)).toBeVisible();

  await clearFilters(page);
  for (const c of all) await expect(shown(page, c.fullName)).toBeVisible();
});

test('AC4 Mark as reserved and Mark as available change every selected candidate at once', async ({ page }) => {
  await signUp(page, newUser('owner'));
  const [lucy, mercy, dina, leah] = ['Lucy Akinyi', 'Mercy Njeri', 'Dina Santos', 'Leah Bautista'] as const;
  for (const name of [lucy, mercy, dina, leah]) await addCandidate(page, candidate(name));
  await openCandidates(page);

  await selectCandidates(page, [lucy, mercy, dina]);
  await bulkAction(page, 'Mark as reserved');
  for (const name of [lucy, mercy, dina]) await expectListStatus(page, name, 'Reserved');
  await expectListStatus(page, leah, 'Available');

  await selectCandidates(page, [lucy, mercy]);
  await unselectCandidates(page, [dina]);
  await bulkAction(page, 'Mark as available');
  for (const name of [lucy, mercy]) await expectListStatus(page, name, 'Available');

  await page.reload();
  for (const name of [lucy, mercy, leah]) await expectListStatus(page, name, 'Available');
  await expectListStatus(page, dina, 'Reserved');
});

test('AC4 a selected candidate hired meanwhile is left unchanged and the screen says how many were skipped', async ({ page, browser }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  const [lucy, mercy, dina] = ['Lucy Akinyi', 'Mercy Njeri', 'Dina Santos'] as const;
  await addCandidate(page, candidate(lucy));
  await addCandidate(page, candidate(mercy));
  const dinaUrl = await addCandidate(page, candidate(dina));
  await openCandidates(page);
  await selectCandidates(page, [lucy, mercy, dina]);

  // Meanwhile the same user hires one of the selected candidates in another browser. (A plain
  // context: signIn() adds the dialog handler, so newSession() would add a second one.)
  const elsewhere = await browser.newContext();
  try {
    const other = await elsewhere.newPage();
    await signIn(other, owner);
    await other.goto(dinaUrl);
    await hire(other);
  } finally {
    await elsewhere.close();
  }

  await bulkAction(page, 'Mark as reserved');
  await expect(page.getByText(skippedMessage(1)).first()).toBeVisible();
  await page.reload();
  for (const name of [lucy, mercy]) await expectListStatus(page, name, 'Reserved');
  await expectListStatus(page, dina, 'Hired');
});

test('AC5 Hire on the detail page sets the status to Hired, and a hired candidate can no longer be selected', async ({ page }) => {
  await signUp(page, newUser('owner'));
  const nadiaUrl = await addCandidate(page, candidate('Nadia Rahman'));
  await addCandidate(page, candidate('Sara Tadesse'));
  await openCandidates(page);
  await expectSelectable(page, 'Nadia Rahman');

  await page.goto(nadiaUrl);
  await hire(page);
  await page.reload();
  await expectStatus(page, 'Hired');

  await openCandidates(page);
  await expectListStatus(page, 'Nadia Rahman', 'Hired');
  await expectNotSelectable(page, 'Nadia Rahman');
  await expectSelectable(page, 'Sara Tadesse');
});

test('AC6 after choosing العربية the list, form and detail screens are in Arabic and right to left; the account labels stay in English', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await addCandidate(page, candidate('Fatima Zahra'));
  await openCandidates(page);
  await chooseLanguage(page, 'العربية');
  await expectDirection(page, 'rtl');
  await expect(action(page, 'Sign out').first()).toBeVisible();

  // The form: a candidate is added through the Arabic labels.
  await openCandidates(page, AR);
  await action(page, AR['Add candidate']).first().click();
  await fillCandidate(page, candidate('Mariam Yusuf'), AR);
  await expectDirection(page, 'rtl');
  await expectNoneOf(page, ENGLISH_WORDS);
  await saveCandidate(page, AR);

  // The list: search, filters and bulk actions through the Arabic labels.
  await openCandidates(page, AR);
  await expectListStatus(page, 'Mariam Yusuf', AR.Available);
  await expect(page.getByText(AR.Filters, { exact: true }).first()).toBeVisible();
  await expectDirection(page, 'rtl');
  await expectNoneOf(page, ENGLISH_WORDS);
  await search(page, 'Yusuf', AR);
  await expect(shown(page, 'Fatima Zahra')).toHaveCount(0);
  await expect(shown(page, 'Mariam Yusuf')).toBeVisible();
  await search(page, '', AR);
  await expect(shown(page, 'Fatima Zahra')).toBeVisible();
  await selectCandidates(page, ['Mariam Yusuf'], AR);
  await bulkAction(page, 'Mark as reserved', AR);
  await expectListStatus(page, 'Mariam Yusuf', AR.Reserved);
  await applyFilters(page, { status: 'Reserved' }, AR);
  await expect(shown(page, 'Fatima Zahra')).toHaveCount(0);
  await expect(shown(page, 'Mariam Yusuf')).toBeVisible();
  await clearFilters(page, AR);
  await expect(shown(page, 'Fatima Zahra')).toBeVisible();
  await selectCandidates(page, ['Mariam Yusuf'], AR);
  await bulkAction(page, 'Mark as available', AR);
  await expectListStatus(page, 'Mariam Yusuf', AR.Available);

  // The detail page.
  await openCandidate(page, 'Mariam Yusuf', AR);
  await expectStatus(page, AR.Available);
  await expectDirection(page, 'rtl');
  await expectNoneOf(page, ENGLISH_WORDS);
  await hire(page, AR);
  await expect(action(page, 'Sign out').first()).toBeVisible();
});

test('AC6 the language choice is kept after signing out and in again, and English switches back', async ({ page }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  await addCandidate(page, candidate('Salma Idris'));
  await openCandidates(page);
  await chooseLanguage(page, 'العربية');
  await expectDirection(page, 'rtl');

  const again = await signOutAndIn(page, owner);
  await expectDirection(again, 'rtl');
  await openCandidates(again, AR);
  await expectListStatus(again, 'Salma Idris', AR.Available);

  await chooseLanguage(again, 'English');
  await expectDirection(again, 'ltr');
  await openCandidates(again);
  await expectListStatus(again, 'Salma Idris', 'Available');
  await expectNoneOf(again, ARABIC_WORDS);

  const third = await signOutAndIn(again, owner);
  await expectDirection(third, 'ltr');
  await openCandidates(third);
  await expectListStatus(third, 'Salma Idris', 'Available');
});

test('AC6 in Arabic, the Not found screen keeps its English label', async ({ page, browser }) => {
  await signUp(page, newUser('owner'));
  const url = await addCandidate(page, candidate('Huda Karim'));

  const elsewhere = await browser.newContext();
  try {
    const other = await elsewhere.newPage();
    await signUp(other, newUser('outsider'));
    await openCandidates(other);
    await chooseLanguage(other, 'العربية');
    await expectDirection(other, 'rtl');
    await openCandidates(other, AR);
    await other.goto(url);
    await expectNotFound(other);
    await expectDirection(other, 'rtl');
  } finally {
    await elsewhere.close();
  }
});

test('AC7 a user of another agency who opens a candidate address sees Not found', async ({ page, browser }) => {
  await signUp(page, newUser('owner'));
  const url = await addCandidate(page, candidate('Joyce Wambui'));
  // Positive control: the owner opens the same address.
  await page.goto(url);
  await expect(page.getByText('Joyce Wambui').first()).toBeVisible();
  await expect(action(page, 'Hire').first()).toBeVisible();
  await expectHiddenFrom(browser, url, newUser('outsider'));
});
