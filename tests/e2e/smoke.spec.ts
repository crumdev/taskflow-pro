import { expect, test } from '@playwright/test';
import { html5Drag, openSync, previewSignIn, trackErrors } from './helpers';

test.beforeEach(async ({ page }) => {
  page.on('dialog', () => {
    throw new Error('unexpected dialog');
  });
});

test('loads with zero console errors and unique ids', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'All School Tasks' })).toBeVisible();
  await expect(page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster')).toBeVisible();
  const duplicateIds = await page.evaluate(() => {
    const counts = new Map<string, number>();
    document.querySelectorAll<HTMLElement>('[id]').forEach((element) => {
      if (!element.id) return;
      counts.set(element.id, (counts.get(element.id) ?? 0) + 1);
    });
    return [...counts.entries()].filter(([, count]) => count > 1).map(([id]) => id);
  });
  expect(duplicateIds).toEqual([]);
  expect(await page.locator('#drawer-project').count()).toBe(1);
  expect(errors).toEqual([]);
});

test('toggles and remembers the theme', async ({ page }) => {
  await page.goto('/');
  const before = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  await page.getByRole('button', { name: 'Toggle Theme' }).click();
  const after = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  expect(after).toBe(!before);
  await page.reload();
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(after);
});

test('opens and closes the sidebar on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const sidebar = page.locator('#sidebar');
  await expect.poll(async () => (await sidebar.boundingBox())?.x ?? 0).toBeLessThan(0);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect.poll(async () => (await sidebar.boundingBox())?.x ?? -1).toBeGreaterThanOrEqual(0);
  await page.getByRole('button', { name: 'Close sidebar' }).click();
  await expect.poll(async () => (await sidebar.boundingBox())?.x ?? 0).toBeLessThan(0);
});

test('keyboard shortcuts focus quick-add, search, and close the drawer', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('n');
  await expect(page.locator('#quick-add-title')).toBeFocused();
  await page.getByRole('heading', { name: 'All School Tasks' }).click();
  await page.keyboard.press('/');
  await expect(page.locator('#search-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster').click();
  await expect(page.locator('#task-drawer')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#drawer-backdrop')).toBeHidden();
});

test('typing in search does not trigger the N shortcut', async ({ page }) => {
  await page.goto('/');
  await page.locator('#search-input').fill('bell');
  await page.locator('#search-input').press('n');
  await expect(page.locator('#search-input')).toBeFocused();
  await expect(page.locator('#search-input')).toHaveValue('belln');
});

test('creates and deletes a department and leaves its tasks with no department', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.locator('#project-name-input').fill('Library');
  await page.getByRole('button', { name: 'Create Department' }).click();
  await expect(page.getByRole('button', { name: 'Library' })).toBeVisible();

  await page.locator('#quick-add-project').selectOption({ label: 'Library' });
  await page.locator('#quick-add-title').fill('Shelve new books');
  await page.getByRole('button', { name: 'Add Task' }).click();
  await expect(page.getByText('Shelve new books')).toBeVisible();

  const row = page.locator('[data-project-id]', { hasText: 'Library' });
  await row.getByRole('button', { name: 'Delete department' }).click();
  await expect(page.getByRole('button', { name: 'Library' })).toHaveCount(0);

  await page.getByText('Shelve new books').click();
  await expect(page.locator('#drawer-project')).toHaveValue('');
  await expect(page.locator('#drawer-project option:checked')).toHaveText('No Department');
});

test('quick-adds a task and escapes HTML in the title', async ({ page }) => {
  await page.goto('/');
  await page.locator('#quick-add-title').fill('<img src=x onerror=alert(1)>');
  await page.getByRole('button', { name: 'Add Task' }).click();
  const title = page.locator('[data-task-title]', { hasText: '<img src=x onerror=alert(1)>' });
  await expect(title).toBeVisible();
  const html = await title.innerHTML();
  expect(html).not.toContain('<img');
  expect(html.toLowerCase()).toContain('&lt;img');
});

test('drags a card across Kanban columns', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-column="todo"] [data-task-id="task-3"]')).toBeVisible();
  await html5Drag(page, '[data-task-id="task-3"]', '[data-column="inprogress"]');
  await expect(page.locator('[data-column="inprogress"] [data-task-id="task-3"]')).toBeVisible();
  await html5Drag(page, '[data-task-id="task-3"]', '[data-column="done"]');
  await expect(page.locator('[data-column="done"] [data-task-id="task-3"]')).toBeVisible();
});

test('lists tasks in every group and sort combination', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.locator('#project-name-input').fill('SortLab');
  await page.getByRole('button', { name: 'Create Department' }).click();
  await page.locator('#quick-add-project').selectOption({ label: 'SortLab' });

  const rows = [
    { title: 'SortCheck Zebra', priority: 'low', due: '2026-12-20' },
    { title: 'SortCheck Alpha', priority: 'urgent', due: '2026-12-01' },
    { title: 'SortCheck Mid', priority: 'medium', due: '2026-12-10' },
  ];
  for (const row of rows) {
    await page.locator('#quick-add-title').fill(row.title);
    await page.locator('#quick-add-priority').selectOption(row.priority);
    await page.locator('#quick-add-due').fill(row.due);
    await page.locator('#quick-add-assignee').selectOption({ label: 'Unassigned' });
    await page.getByRole('button', { name: 'Add Task' }).click();
  }

  await page.getByRole('button', { name: 'List' }).click();
  const titles = page.locator('#workspace-container [data-task-title]');

  await page.locator('#group-status-btn').click();
  await page.locator('#list-sort-select').selectOption('priority');
  await expect(page.locator('[data-group-label]')).toHaveText(['To Do']);
  await expect(titles).toHaveText(['SortCheck Alpha', 'SortCheck Mid', 'SortCheck Zebra']);

  await page.locator('#list-sort-select').selectOption('due');
  await expect(titles).toHaveText(['SortCheck Alpha', 'SortCheck Mid', 'SortCheck Zebra']);

  await page.locator('#list-sort-select').selectOption('created');
  await expect(titles).toHaveText(['SortCheck Mid', 'SortCheck Alpha', 'SortCheck Zebra']);

  await page.locator('#group-project-btn').click();
  await expect(page.locator('[data-group-label]')).toHaveText(['SortLab']);

  await page.locator('#group-assignee-btn').click();
  await expect(page.locator('[data-group-label]')).toHaveText(['Unassigned']);
});

test('edits a task in the drawer, updates subtask progress, and deletes it', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster').click();
  await expect(page.locator('#drawer-subtask-progress')).toHaveText('1/2');
  await expect(page.locator('#drawer-subtask-bar')).toHaveAttribute('style', /width:\s*50%/);

  await page.locator('#new-subtask-input').fill('Post the roster by the office');
  await page.locator('#drawer-body').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.locator('#drawer-subtask-progress')).toHaveText('1/3');

  await page.getByRole('checkbox', { name: 'Publish shared Google Sheet to all faculty' }).click();
  await expect(page.locator('#drawer-subtask-progress')).toHaveText('2/3');
  await page.getByRole('button', { name: 'Delete subtask Publish shared Google Sheet to all faculty' }).click();
  await expect(page.locator('#drawer-subtask-progress')).toHaveText('1/2');

  await page.locator('#drawer-title').fill('Updated bell schedule roster');
  await page.locator('#drawer-notes').fill('Call the transportation lead');
  await page.locator('#drawer-tags').fill('schedule, buses');
  await page.locator('#drawer-due').fill('2026-12-15');
  await page.locator('#drawer-assignee').selectOption({ label: 'David Kim (Facilities)' });
  await page.locator('#drawer-priority').selectOption('urgent');
  await page.locator('#drawer-title').blur();

  await page.keyboard.press('Escape');
  await page.getByText('Updated bell schedule roster').click();
  await expect(page.locator('#drawer-notes')).toHaveValue('Call the transportation lead');
  await expect(page.locator('#drawer-tags')).toHaveValue('schedule, buses');
  await expect(page.locator('#drawer-due')).toHaveValue('2026-12-15');
  await expect(page.locator('#drawer-assignee')).toHaveValue('staff-david');
  await expect(page.locator('#drawer-priority')).toHaveValue('urgent');

  await page.getByRole('button', { name: 'Delete Task' }).click();
  await expect(page.getByText('Updated bell schedule roster')).toHaveCount(0);
});

test('round-trips a JSON backup', async ({ page }) => {
  await page.goto('/');
  await openSync(page);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON Backup' }).click();
  const download = await downloadPromise;
  const filePath = await download.path();
  expect(filePath).toBeTruthy();

  await page.keyboard.press('Escape');
  await page.locator('#quick-add-title').fill('Temporary export marker');
  await page.getByRole('button', { name: 'Add Task' }).click();
  await expect(page.getByText('Temporary export marker')).toBeVisible();

  await openSync(page);
  await page.locator('#import-json-input').setInputFiles(filePath!);
  await expect(page.getByText('Temporary export marker')).toHaveCount(0);
  await expect(page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster')).toBeVisible();
});

test('still shows the sample board when localStorage is blocked', async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    const deny = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
    Storage.prototype.getItem = deny;
    Storage.prototype.setItem = deny;
    Storage.prototype.removeItem = deny;
  });
  const page = await context.newPage();
  const errors = trackErrors(page);
  await page.goto('/');
  await expect(page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster')).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
});

test('preview staff sign-in updates My Tasks', async ({ page }) => {
  await page.goto('/');
  await previewSignIn(page, 'Elena Rostova (IEP Coord)');
  await expect(page.locator('#header-auth-container')).toContainText('Elena Rostova (IEP Coord)');
  await page.getByRole('button', { name: /My Tasks/ }).click();
  await expect(page.getByRole('heading', { name: 'My Assigned Tasks' })).toBeVisible();
  await expect(page.getByText('Q3 Annual IEP Review Calendar Audit')).toBeVisible();
  await expect(page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster')).toHaveCount(0);
});

test('a parent sees family tasks only and cannot delete departments', async ({ page }) => {
  await page.goto('/');
  await previewSignIn(page, 'Alex Rivera (Parent)');
  await expect(page.getByText('Sign up for spring conference week')).toBeVisible();
  await expect(page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'New', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete department' })).toHaveCount(0);
  await expect(page.locator('#list-controls-bar')).toBeVisible();
});

test('marking a repeating task done creates the next occurrence', async ({ page }) => {
  await page.goto('/');
  await page.locator('#quick-add-title').fill('Monthly fire drill log');
  await page.locator('#quick-add-due').fill('2026-12-09');
  await page.getByRole('button', { name: 'Add Task' }).click();
  await page.locator('[data-task-title]', { hasText: 'Monthly fire drill log' }).click();
  await page.locator('#drawer-recurrence').selectOption('weekly');
  await page.getByRole('button', { name: 'Mark Complete' }).click();
  await expect(page.locator('[data-column="done"] [data-task-title="Monthly fire drill log"]')).toHaveCount(1);
  await expect(page.locator('[data-column="todo"] [data-task-title="Monthly fire drill log"]')).toHaveCount(1);
});

test('switches the interface to Spanish and dismisses onboarding', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#onboarding-banner')).toBeVisible();
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('#onboarding-banner')).toBeHidden();
  await page.getByRole('button', { name: 'Español' }).click();
  await expect(page.getByRole('button', { name: /Mis tareas/ })).toBeVisible();
  await page.reload();
  await expect(page.locator('#onboarding-banner')).toBeHidden();
  await expect(page.getByRole('button', { name: /Mis tareas/ })).toBeVisible();
});
