import { expect, test } from '@playwright/test';

const HOSTED_CONFIG = {
  apiKey: 'hosted-preview-key',
  authDomain: 'hosted-preview.firebaseapp.com',
  projectId: 'hosted-preview',
  storageBucket: 'hosted-preview.firebasestorage.app',
  messagingSenderId: '123456789012',
};

test('loads Hosting init.json and offers Google sign-in without a pasted config', async ({ page }) => {
  await page.route('**/__/firebase/init.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(HOSTED_CONFIG),
    });
  });
  await page.goto('/');
  await expect(page.locator('#topbar-sync-label')).toHaveText('Ready to Sign In', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Sign in with Google', exact: true })).toBeVisible();
  await page.locator('#topbar-sync-badge').click();
  await expect(page.locator('#modal-status-desc')).not.toContainText('Paste your school');
  await expect(page.locator('#firebase-config-input')).toHaveValue('');
});

test('keeps Sign in with Google fully visible on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/__/firebase/init.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(HOSTED_CONFIG),
    });
  });
  await page.goto('/');
  const signIn = page.getByRole('button', { name: 'Sign in with Google', exact: true });
  await expect(signIn).toBeVisible({ timeout: 15_000 });
  const box = await signIn.boundingBox();
  expect(box).toBeTruthy();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
});

test('stays in local demo mode when init.json is missing', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'All School Tasks' })).toBeVisible();
  await expect(page.locator('#topbar-sync-label')).toHaveText('Demo Mode');
});

test('a pasted local config still overrides Hosting init.json', async ({ page }) => {
  await page.route('**/__/firebase/init.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(HOSTED_CONFIG),
    });
  });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('taskflow_school_fb_config_v2', JSON.stringify({
      apiKey: 'local-override-key',
      projectId: 'local-override',
      authEmulator: 'http://127.0.0.1:9099',
      firestoreEmulatorHost: '127.0.0.1',
      firestoreEmulatorPort: 8080,
    }));
  });
  await page.reload();
  await page.locator('#topbar-sync-badge').click();
  await expect(page.locator('#firebase-config-input')).toHaveValue(/local-override/);
});
