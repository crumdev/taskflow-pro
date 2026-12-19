import { expect, test } from '@playwright/test';

test('print media shows a department briefing of the current filter and hides controls', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Today' }).click();
  await page.emulateMedia({ media: 'print' });

  const briefing = page.locator('#print-briefing');
  await expect(briefing).toBeVisible();
  await expect(page.locator('#print-briefing-date')).toContainText(/\d{4}/);
  await expect(briefing.getByRole('heading', { name: 'Administration' })).toBeVisible();
  await expect(briefing.getByText('Finalize Fall Semester Bell Schedule & Duty Roster')).toBeVisible();
  await expect(briefing.getByText('Sarah Jenkins (Principal)')).toBeVisible();
  await expect(briefing.getByText('In Progress')).toBeVisible();
  await expect(briefing.getByText('Order STEM Lab Chromebook Charging Carts')).toHaveCount(0);

  await expect(page.locator('#sidebar')).toBeHidden();
  await expect(page.locator('#quick-add-form')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Add Task' })).toBeHidden();
  await expect(page.locator('#task-drawer')).toBeHidden();
  await expect(page.locator('#sync-modal')).toBeHidden();
});
