import { expect, test } from '@playwright/test';

test('registers a service worker and opens the board offline after the first visit', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'All School Tasks' })).toBeVisible();

  const registered = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    const registration = await navigator.serviceWorker.ready;
    return Boolean(registration.active);
  });
  expect(registered).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'All School Tasks' })).toBeVisible();
  await expect(page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster')).toBeVisible();
  await context.setOffline(false);
});

test('serves sw.js next to the app shell', async ({ request }) => {
  const response = await request.get('/sw.js');
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain('networkFirst');
});
