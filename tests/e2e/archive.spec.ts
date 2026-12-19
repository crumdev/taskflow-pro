import { expect, test } from '@playwright/test';
import { previewSignIn } from './helpers';

test('archives done tasks in bulk after a confirm that shows the count', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Complete Monthly Fire Drill & AED Inspection Log')).toBeVisible();
  await page.getByRole('button', { name: 'Archive done tasks' }).click();
  await expect(page.getByRole('dialog', { name: 'Archive done tasks' })).toBeVisible();
  await expect(page.locator('#archive-confirm-copy')).toContainText('1');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Complete Monthly Fire Drill & AED Inspection Log')).toBeVisible();

  await page.getByRole('button', { name: 'Archive done tasks' }).click();
  await page.getByRole('button', { name: 'Archive 1 done task' }).click();
  await expect(page.getByText('Complete Monthly Fire Drill & AED Inspection Log')).toHaveCount(0);
  await expect(page.locator('#count-all')).toHaveText('3');

  await page.getByRole('button', { name: /Archived/ }).click();
  await expect(page.getByRole('heading', { name: 'Archived Tasks' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Complete Monthly Fire Drill & AED Inspection Log', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Restore Complete Monthly Fire Drill & AED Inspection Log' }).click();
  await page.getByRole('button', { name: /All Tasks/ }).click();
  await expect(page.getByRole('button', { name: 'Complete Monthly Fire Drill & AED Inspection Log', exact: true })).toBeVisible();
});

test('archives one task from the drawer and keeps it off print and calendar', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster').click();
  await page.getByRole('button', { name: 'Archive task' }).click();
  await expect(page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster')).toHaveCount(0);

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#print-briefing')).not.toContainText('Finalize Fall Semester Bell Schedule');
  await page.emulateMedia({ media: 'screen' });

  await page.getByRole('button', { name: /Archived/ }).click();
  await page.getByRole('button', { name: 'Finalize Fall Semester Bell Schedule & Duty Roster', exact: true }).click();
  await expect(page.locator('#drawer-google-calendar')).toBeHidden();
  await expect(page.locator('#drawer-ics-download')).toBeDisabled();
});

test('does not offer bulk archive when no done tasks remain', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Archive done tasks' }).click();
  await page.getByRole('button', { name: 'Archive 1 done task' }).click();
  await page.getByRole('button', { name: 'Archive done tasks' }).click();
  await expect(page.getByRole('dialog', { name: 'Archive done tasks' })).toBeHidden();
  await expect(page.getByText('There are no done tasks to archive.')).toBeVisible();
});

test('lets faculty restore archived tasks and hides permanent delete', async ({ page }) => {
  await page.goto('/');
  await previewSignIn(page, 'Marcus Rivera (Dept Chair)');
  await page.getByRole('button', { name: 'Archive done tasks' }).click();
  await page.getByRole('button', { name: 'Archive 1 done task' }).click();
  await page.getByRole('button', { name: /Archived/ }).click();
  await expect(page.getByRole('button', { name: 'Restore Complete Monthly Fire Drill & AED Inspection Log' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete Complete Monthly Fire Drill & AED Inspection Log' })).toHaveCount(0);
});

test('lets an admin permanently delete an archived task after confirm', async ({ page }) => {
  await page.goto('/');
  await previewSignIn(page, 'Sarah Jenkins (Principal)');
  await page.getByRole('button', { name: 'Archive done tasks' }).click();
  await page.getByRole('button', { name: 'Archive 1 done task' }).click();
  await page.getByRole('button', { name: /Archived/ }).click();
  await page.getByRole('button', { name: 'Delete Complete Monthly Fire Drill & AED Inspection Log' }).click();
  await expect(page.getByRole('dialog', { name: 'Delete task permanently' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByText('Complete Monthly Fire Drill & AED Inspection Log')).toHaveCount(0);
});
