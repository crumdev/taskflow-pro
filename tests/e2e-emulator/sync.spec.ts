import { expect, test, type Page } from '@playwright/test';

const CONFIG = {
  apiKey: 'demo-taskflow-key',
  authDomain: 'demo-taskflow.firebaseapp.com',
  projectId: 'demo-taskflow',
  authEmulator: 'http://127.0.0.1:9099',
  firestoreEmulatorHost: '127.0.0.1',
  firestoreEmulatorPort: 8080,
};

async function createEmulatorUser(email: string, password: string) {
  const signUp = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const created = await signUp.json() as { idToken?: string; error?: { message?: string } };
  if (!created.idToken) {
    const signIn = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    const existing = await signIn.json() as { idToken?: string };
    if (!existing.idToken) throw new Error(`Could not create emulator user ${email}: ${created.error?.message || 'unknown'}`);
    created.idToken = existing.idToken;
  }
  const lookup = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:lookup?key=demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: created.idToken }),
  });
  const account = await lookup.json() as { users?: Array<{ localId?: string }> };
  const localId = account.users?.[0]?.localId;
  if (!localId) throw new Error(`Could not look up emulator user ${email}`);
  const verified = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ localId, emailVerified: true }),
  });
  if (!verified.ok) throw new Error(`Could not verify emulator user ${email}`);
}

async function connectAndSignIn(page: Page, email: string, password: string) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('#topbar-sync-badge').click();
  await page.locator('#firebase-config-input').fill(JSON.stringify(CONFIG));
  await page.locator('#allowed-domain-input').fill('yourschool.org');
  await page.locator('#workspace-id-input').fill('emulator-sync');
  await page.getByRole('button', { name: 'Save Settings' }).click();
  await expect.poll(async () => page.evaluate(() => typeof (window as unknown as { taskflowEmulatorSignIn?: unknown }).taskflowEmulatorSignIn)).toBe('function');
  await page.evaluate(async ({ email: nextEmail, password: nextPassword }) => {
    const signIn = (window as unknown as { taskflowEmulatorSignIn?: (email: string, password: string) => Promise<void> }).taskflowEmulatorSignIn;
    if (!signIn) throw new Error('emulator sign-in hook missing');
    await signIn(nextEmail, nextPassword);
  }, { email, password });
  await expect.poll(async () => {
    const pending = await page.getByRole('heading', { name: 'Waiting for an admin to approve you' }).isVisible().catch(() => false);
    const header = await page.locator('#header-auth-container').textContent();
    return pending || Boolean(header?.includes(email.split('@')[0]));
  }, { timeout: 15_000 }).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#sync-modal')).toBeHidden();
}

test('two signed-in windows sync a new task through the Firestore emulator', async ({ browser }) => {
  const password = 'staff-pass-1';
  await createEmulatorUser('ada@yourschool.org', password);
  await createEmulatorUser('terry@yourschool.org', password);

  const adminContext = await browser.newContext();
  const teacherContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  const teacherPage = await teacherContext.newPage();

  await connectAndSignIn(adminPage, 'ada@yourschool.org', password);
  await connectAndSignIn(teacherPage, 'terry@yourschool.org', password);

  await expect(adminPage.locator('#header-auth-container')).toContainText('Admin');
  await expect(teacherPage.getByRole('heading', { name: 'Waiting for an admin to approve you' })).toBeVisible({ timeout: 15_000 });
  await adminPage.getByRole('button', { name: 'Approve terry as Faculty' }).click();
  await expect(teacherPage.locator('#header-auth-container')).toContainText('Faculty', { timeout: 15_000 });

  const title = `Sync check ${Date.now()}`;
  await adminPage.locator('#quick-add-title').fill(title);
  await adminPage.getByRole('button', { name: 'Add Task' }).click();
  await expect(adminPage.getByText(title)).toBeVisible();
  await expect(teacherPage.getByText(title)).toBeVisible({ timeout: 15_000 });

  await teacherPage.getByText(title).click();
  await teacherPage.locator('#drawer-title').fill(`${title} edited`);
  await teacherPage.locator('#drawer-title').blur();
  await expect(adminPage.getByText(`${title} edited`)).toBeVisible({ timeout: 15_000 });

  await adminPage.getByText(`${title} edited`).click();
  await adminPage.getByRole('button', { name: 'Archive task' }).click();
  await expect(adminPage.getByText(`${title} edited`)).toHaveCount(0);
  await expect(teacherPage.getByText(`${title} edited`)).toHaveCount(0, { timeout: 15_000 });
  await teacherPage.keyboard.press('Escape');
  await teacherPage.getByRole('button', { name: /Archived/ }).click();
  await expect(teacherPage.getByRole('button', { name: `${title} edited`, exact: true })).toBeVisible({ timeout: 15_000 });

  await adminContext.close();
  await teacherContext.close();
});
