import { expect, test } from '@playwright/test';

test('AC1 home page shows the heading', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Hello benchmark' })).toBeVisible();
});

test('AC2 health endpoint answers 200', async ({ request }) => {
  const res = await request.get('/health');
  expect(res.status()).toBe(200);
});
