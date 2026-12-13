import { expect, test } from '@playwright/test';

// The header and its guard in the running app (spec 006 FR-019, research R8, R10). The flows of
// sign-up, invitation and acceptance are in flows.spec.ts.

test('a signed-out visit to / goes to sign-in, keeping the path to return to', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in\?next=%2F$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await expect(page.locator('input[name="password"]')).toHaveAttribute('type', 'password');
});

test('switching to Arabic turns the page right to left', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByRole('heading', { level: 1, name: 'تسجيل الدخول' })).toBeVisible();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('pages say Referrer-Policy: same-origin', async ({ page }) => {
  const res = await page.goto('/sign-in');
  expect(res?.headers()['referrer-policy']).toBe('same-origin');
});
