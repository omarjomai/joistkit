import { expect, test, type Page } from '@playwright/test';
import { action, field, newUser, signUp } from '../../_support/app.ts';
import { addVolunteer, fillVolunteer, openVolunteer, openVolunteers, type VolunteerData } from '../../_support/backoffice.ts';

const MOBILE = 'Mobile number';
const save = (page: Page) => page.getByRole('button', { name: 'Save', exact: true });

/** Opens the add form, which must name the number field "Mobile number" (AC1). */
async function openAddForm(page: Page): Promise<void> {
  await openVolunteers(page);
  await action(page, 'Add volunteer').click();
  await expect(field(page, MOBILE)).toBeVisible();
}

/**
 * The label of the number field on the open add form. Only AC1 pins "Mobile number"; the other
 * checks also accept the former "Phone" label, so on the start state each fails for its own
 * criterion rather than at the missing field.
 */
async function formNumberLabel(page: Page): Promise<string> {
  await openVolunteers(page);
  await action(page, 'Add volunteer').click();
  await expect(field(page, MOBILE).or(field(page, 'Phone')).first()).toBeVisible();
  return (await field(page, MOBILE).count()) > 0 ? MOBILE : 'Phone';
}

/**
 * What the screen shows next to the field: the visible texts within 40 px of it (its own label and
 * the neighbouring fields' labels included), and the browser's own validation message when the
 * form uses native validation, which the browser shows next to the field on submit. Throws while
 * the field is not on screen (for example when a save went through and the form closed).
 */
async function nextTo(page: Page, label: string): Promise<{ texts: string[]; native: string }> {
  return field(page, label).evaluate(
    (el, px) => {
      const input = el as HTMLInputElement;
      const box = input.getBoundingClientRect();
      if (!input.isConnected || box.width === 0 || box.height === 0) throw new Error('the field is not on screen');
      const texts: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent?.trim();
        if (!text) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const near = [...range.getClientRects()].some(
          (r) => r.width > 0 && r.height > 0 && Math.max(0, r.left - box.right, box.left - r.right) <= px && Math.max(0, r.top - box.bottom, box.top - r.bottom) <= px,
        );
        if (near) texts.push(text);
      }
      const native = input.form && !input.form.noValidate && !input.validity.valid ? input.validationMessage : '';
      return { texts, native };
    },
    40,
    { timeout: 2000 },
  );
}

/**
 * On the open volunteer form, fills `v` and clicks Save: the save must be refused, with a message
 * (a text that was not there before) next to the number field, and the form stays open.
 */
async function expectRefused(page: Page, v: VolunteerData): Promise<void> {
  await expect(field(page, MOBILE)).toBeVisible();
  await fillVolunteer(page, { ...v, phone: undefined }, MOBILE);
  const before = (await nextTo(page, MOBILE)).texts;
  await field(page, MOBILE).fill(v.phone ?? '');
  await save(page).click();
  await expect
    .poll(
      async () => {
        const now = await nextTo(page, MOBILE).catch(() => null);
        return now !== null && (now.native !== '' || now.texts.some((text) => !before.includes(text)));
      },
      { message: `a message should appear next to "${MOBILE}" for "${v.phone ?? ''}"` },
    )
    .toBe(true);
  await expect(save(page)).toBeVisible();
}

const row = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name });

test('AC1 the add form names the field "Mobile number" and refuses an empty or invalid number with a message next to it, saving nothing', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await openAddForm(page);
  await fillVolunteer(page, { fullName: 'Lina Haddad', phone: '0551234567' }, MOBILE);
  await save(page).click();
  await expect(save(page)).toBeHidden();

  const refused: [string, string][] = [
    ['Walid Jebali', ''],
    ['Mouna Kefi', '12345'],
    ['Tarek Zouari', '0612345678'],
    ['Rania Ferchichi', '05512345678'],
  ];
  for (const [fullName, phone] of refused) {
    await openAddForm(page);
    await expectRefused(page, { fullName, phone });
  }

  await openVolunteers(page);
  await expect(page.getByText('Lina Haddad', { exact: true })).toBeVisible();
  for (const [fullName] of refused) await expect(page.getByText(fullName, { exact: true })).toHaveCount(0);
});

test('AC1 the edit form refuses to clear or break a saved number, and the saved number stays', async ({ page }) => {
  await signUp(page, newUser('owner'));
  await openAddForm(page);
  await fillVolunteer(page, { fullName: 'Salma Rekik', phone: '0557654321' }, MOBILE);
  await save(page).click();
  await expect(save(page)).toBeHidden();

  for (const phone of ['', '0412345678']) {
    await openVolunteer(page, 'Salma Rekik');
    await action(page, 'Edit').first().click();
    await expectRefused(page, { fullName: 'Salma Rekik', phone });
  }
  await openVolunteer(page, 'Salma Rekik');
  await expect(page.getByText('0557654321').first()).toBeVisible();
});

test('AC2 spaces and dashes typed in the number are accepted and removed before saving', async ({ page }) => {
  await signUp(page, newUser('owner'));
  const label = await formNumberLabel(page);
  await addVolunteer(page, { fullName: 'Nadia Hamdi', phone: '05 51-23 45 67' }, label);
  await expect(page.getByText('0551234567').first()).toBeVisible();
  await expect(page.getByText('05 51-23 45 67')).toHaveCount(0);
  await openVolunteers(page);
  await expect(row(page, 'Nadia Hamdi')).toContainText('0551234567');
  await expect(row(page, 'Nadia Hamdi')).not.toContainText('05 51-23 45 67');

  await openVolunteer(page, 'Nadia Hamdi');
  await action(page, 'Edit').first().click();
  await fillVolunteer(page, { fullName: 'Nadia Hamdi', phone: '055-987-6543' }, label);
  await save(page).click();
  await expect(save(page)).toBeHidden();
  await openVolunteer(page, 'Nadia Hamdi');
  await expect(page.getByText('0559876543').first()).toBeVisible();
  await expect(page.getByText('055-987-6543')).toHaveCount(0);
  await openVolunteers(page);
  await expect(row(page, 'Nadia Hamdi')).toContainText('0559876543');
});

test('AC4 the volunteers list shows the "Mobile number" column', async ({ page }) => {
  await signUp(page, newUser('owner'));
  const label = await formNumberLabel(page);
  await addVolunteer(page, { fullName: 'Youssef Mansour', phone: '0553334444' }, label);
  await openVolunteers(page);
  await expect(row(page, 'Youssef Mansour')).toContainText('0553334444');
  await expect(page.getByRole('columnheader', { name: MOBILE, exact: true })).toBeVisible();
});
