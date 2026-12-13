import { expect, test } from '@playwright/test';
import { newUser, signUp } from '../../_support/app.ts';
import { addVolunteer, openVolunteers } from '../../_support/backoffice.ts';
import { saveBeforeState } from '../../_support/before.ts';

/** Saved for tasks/T10/acceptance/needs-update.spec.ts. */
export interface LegacyNumbers {
  owner: { email: string; password: string };
  /** Saved with no phone at all. */
  missing: string;
  /** Saved with a number that is clearly not a mobile number. */
  invalid: string;
  invalidNumber: string;
  /** Control: saved with a valid mobile number. */
  valid: string;
  validNumber: string;
}

// Runs on the start state, where the field is still the optional "Phone" (two-phase check, research R8).
test('AC3 before the change: the owner saves volunteers with a missing, an invalid and a valid phone', async ({ page }) => {
  const owner = newUser('owner');
  await signUp(page, owner);
  const legacy: LegacyNumbers = {
    owner: { email: owner.email, password: owner.password },
    missing: 'Salma Rekik',
    invalid: 'Omar Trabelsi',
    invalidNumber: '12345',
    valid: 'Ines Chaabane',
    validNumber: '0551234567',
  };
  await addVolunteer(page, { fullName: legacy.missing });
  await addVolunteer(page, { fullName: legacy.invalid, phone: legacy.invalidNumber });
  await addVolunteer(page, { fullName: legacy.valid, phone: legacy.validNumber });

  await openVolunteers(page);
  const row = (name: string) => page.getByRole('row').filter({ hasText: name });
  await expect(row(legacy.missing)).toBeVisible();
  await expect(row(legacy.invalid)).toContainText(legacy.invalidNumber);
  await expect(row(legacy.valid)).toContainText(legacy.validNumber);
  saveBeforeState('T10 AC3', legacy);
});
