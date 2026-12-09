import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectAccessible(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const blocking = results.violations.filter((violation) =>
    violation.impact === 'critical' || violation.impact === 'serious' || violation.impact === 'moderate',
  );
  const summary = blocking
    .map((violation) => {
      const targets = violation.nodes.map((node) => node.target.join(' ')).join('; ');
      return `${violation.id} [${violation.impact}] ${targets}`;
    })
    .join('\n');
  expect(blocking, `${label}\n${summary}`).toEqual([]);
}

test('main board, drawer, and setup dialog meet WCAG 2.2 AA checks', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'All School Tasks' })).toBeVisible();
  await expectAccessible(page, 'board');

  await page.getByRole('button', { name: 'Toggle Theme' }).click();
  await expectAccessible(page, 'opposite theme');

  await page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster').click();
  await expect(page.locator('#task-drawer')).toBeVisible();
  await expectAccessible(page, 'drawer');
  await page.keyboard.press('Escape');

  await page.locator('#topbar-sync-badge').click();
  await expect(page.locator('#sync-modal')).toBeVisible();
  await expectAccessible(page, 'setup dialog');
});

test('phone width keeps the menu and quick-add usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('button', { name: /My Tasks/ })).toBeVisible();
  await expect(page.locator('#quick-add-title')).toBeVisible();
  await expectAccessible(page, 'mobile menu');
});
