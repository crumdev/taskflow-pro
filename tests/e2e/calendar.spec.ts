import { expect, test } from '@playwright/test';

test('a task with a due date can be added to Google Calendar or downloaded as ICS', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster').click();
  await expect(page.locator('#task-drawer')).toBeVisible();

  const google = page.getByRole('link', { name: 'Add to Google Calendar' });
  await expect(google).toBeVisible();
  await expect(google).toHaveAttribute('href', /calendar\.google\.com\/calendar\/render/);
  await expect(google).toHaveAttribute('target', '_blank');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download .ics' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.ics$/);
  const path = await download.path();
  expect(path).toBeTruthy();
});

test('calendar export stays unavailable until the task has a due date', async ({ page }) => {
  await page.goto('/');
  await page.locator('#quick-add-title').fill('No date staff note');
  await page.getByRole('button', { name: 'Add Task' }).click();
  await page.getByText('No date staff note').click();
  await expect(page.locator('#task-drawer')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add to Google Calendar' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Download .ics' })).toBeDisabled();
  await expect(page.getByText('Add a due date before exporting this task to a calendar.')).toBeVisible();
});
