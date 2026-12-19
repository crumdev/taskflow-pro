import { expect, type Page } from '@playwright/test';

export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      if (message.text().includes('/__/firebase/init.json')) return;
      errors.push(message.text());
    }
  });
  page.on('dialog', () => errors.push('unexpected dialog'));
  return errors;
}

export async function html5Drag(page: Page, from: string, to: string) {
  await page.evaluate(({ fromSelector, toSelector }) => {
    const source = document.querySelector(fromSelector);
    const target = document.querySelector(toSelector);
    if (!source || !target) throw new Error(`drag target missing: ${fromSelector} -> ${toSelector}`);
    const dataTransfer = new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
    source.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer }));
  }, { fromSelector: from, toSelector: to });
}

export async function openSync(page: Page) {
  await page.locator('#topbar-sync-badge').click();
  await expect(page.locator('#sync-modal')).toBeVisible();
}

export async function previewSignIn(page: Page, staffName: string) {
  await openSync(page);
  await page.locator('#preview-staff-select').selectOption({ label: staffName });
  await page.getByRole('button', { name: 'Preview Staff Sign-In' }).click();
  await expect(page.locator('#sync-modal')).toBeHidden();
}
