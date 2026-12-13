import { expect, test, type Page } from '@playwright/test';
import { action, field, signIn } from '../../_support/app.ts';
import { fillVolunteer, openVolunteer, openVolunteers } from '../../_support/backoffice.ts';
import { loadBeforeState } from '../../_support/before.ts';
import type { LegacyNumbers } from '../before/legacy-numbers.spec.ts';

const MOBILE = 'Mobile number';
const save = (page: Page) => page.getByRole('button', { name: 'Save', exact: true });
const row = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name });

/**
 * The label of the number field on the open form. Only AC1 (mobile-number.spec.ts) pins
 * "Mobile number"; this check also accepts the former "Phone" label so that it fails only for AC3.
 */
async function formNumberLabel(page: Page): Promise<string> {
  await expect(field(page, MOBILE).or(field(page, 'Phone')).first()).toBeVisible();
  return (await field(page, MOBILE).count()) > 0 ? MOBILE : 'Phone';
}

// The volunteers were saved on the start state by tasks/T10/before/legacy-numbers.spec.ts. This test
// fixes one of them, so it runs once per before phase.
test('AC3 volunteers saved before the change with a missing or invalid number show "Needs update" until a valid number is saved', async ({ page }) => {
  const legacy = loadBeforeState<LegacyNumbers>('T10 AC3');
  await signIn(page, legacy.owner);

  await openVolunteers(page);
  await expect(row(page, legacy.valid)).toContainText(legacy.validNumber);
  await expect(row(page, legacy.missing)).toContainText('Needs update');
  await expect(row(page, legacy.invalid)).toContainText('Needs update');
  await expect(row(page, legacy.valid)).not.toContainText('Needs update');

  for (const name of [legacy.missing, legacy.invalid]) {
    await openVolunteer(page, name);
    await expect(page.getByText('Needs update').first()).toBeVisible();
  }
  await openVolunteer(page, legacy.valid);
  await expect(page.getByText(legacy.validNumber).first()).toBeVisible();
  await expect(page.getByText('Needs update')).toHaveCount(0);

  // A valid number clears the flag; the other flagged volunteer keeps it.
  await openVolunteer(page, legacy.missing);
  await action(page, 'Edit').first().click();
  await fillVolunteer(page, { fullName: legacy.missing, phone: '0557778888' }, await formNumberLabel(page));
  await save(page).click();
  await expect(save(page)).toBeHidden();
  await openVolunteer(page, legacy.missing);
  await expect(page.getByText('0557778888').first()).toBeVisible();
  await expect(page.getByText('Needs update')).toHaveCount(0);

  await openVolunteers(page);
  await expect(row(page, legacy.missing)).toContainText('0557778888');
  await expect(row(page, legacy.missing)).not.toContainText('Needs update');
  await expect(row(page, legacy.invalid)).toContainText('Needs update');
});
