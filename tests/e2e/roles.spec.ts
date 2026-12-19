import { expect, test } from '@playwright/test';
import { previewSignIn } from './helpers';

test('an admin can change a faculty member to admin and the last-admin guard explains itself', async ({ page }) => {
  await page.goto('/');
  await previewSignIn(page, 'Sarah Jenkins (Principal)');
  await expect(page.getByRole('heading', { name: 'Staff roles' })).toBeVisible();

  const sarahRole = page.getByLabel('Role for Sarah Jenkins (Principal)');
  await expect(sarahRole).toBeVisible();
  await expect(sarahRole.locator('option')).toHaveText(['Admin', 'Faculty']);
  await sarahRole.selectOption('faculty');
  await expect(page.locator('#staff-roles-status')).toHaveText('This is the last admin. Promote another staff member to admin before changing this role.');
  await expect(sarahRole).toHaveValue('admin');

  await page.getByLabel('Role for Marcus Rivera (Dept Chair)').selectOption('admin');
  await expect(page.getByLabel('Role for Marcus Rivera (Dept Chair)')).toHaveValue('admin');

  await sarahRole.selectOption('faculty');
  await expect(page.locator('#header-auth-container')).toContainText('Faculty');
  await expect(page.getByRole('heading', { name: 'Staff roles' })).toHaveCount(0);
});

test('a faculty member cannot see or use the role picker', async ({ page }) => {
  await page.goto('/');
  await previewSignIn(page, 'Marcus Rivera (Dept Chair)');
  await expect(page.locator('#header-auth-container')).toContainText('Faculty');
  await expect(page.locator('#staff-roles-panel')).toBeHidden();
  await expect(page.getByLabel('Role for Sarah Jenkins (Principal)')).toHaveCount(0);
});

test('a saved legacy teacher role is shown and treated as faculty', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const members = JSON.parse(localStorage.getItem('taskflow_school_members_v2') || '[]') as Array<{ uid: string; role: string }>;
    const marcus = members.find((member) => member.uid === 'staff-marcus');
    if (marcus) marcus.role = 'teacher';
    localStorage.setItem('taskflow_school_members_v2', JSON.stringify(members));
  });
  await page.reload();
  await previewSignIn(page, 'Marcus Rivera (Dept Chair)');
  await expect(page.locator('#header-auth-container')).toContainText('Faculty');
  await expect(page.locator('#staff-roles-panel')).toBeHidden();
});
