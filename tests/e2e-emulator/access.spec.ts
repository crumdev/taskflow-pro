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
  const created = await signUp.json() as { idToken?: string };
  if (!created.idToken) {
    const signIn = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    const existing = await signIn.json() as { idToken?: string };
    if (!existing.idToken) throw new Error(`Could not create emulator user ${email}`);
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

async function connectAndSignIn(page: Page, email: string, password: string, workspaceId: string) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('#topbar-sync-badge').click();
  await page.locator('#firebase-config-input').fill(JSON.stringify(CONFIG));
  await page.locator('#workspace-id-input').fill(workspaceId);
  await page.getByRole('button', { name: 'Save Settings' }).click();
  await expect.poll(async () => page.evaluate(() => typeof (window as unknown as { taskflowEmulatorSignIn?: unknown }).taskflowEmulatorSignIn)).toBe('function');
  await page.evaluate(async ({ email: nextEmail, password: nextPassword }) => {
    const signIn = (window as unknown as { taskflowEmulatorSignIn?: (email: string, password: string) => Promise<void> }).taskflowEmulatorSignIn;
    if (!signIn) throw new Error('emulator sign-in hook missing');
    await signIn(nextEmail, nextPassword);
  }, { email, password });
}

test('a later sign-in waits for approval and an admin can approve them', async ({ browser }) => {
  const password = 'staff-pass-1';
  const workspaceId = `access-${Date.now()}`;
  await createEmulatorUser('ada-access@yourschool.org', password);
  await createEmulatorUser('pat-access@gmail.com', password);

  const adminContext = await browser.newContext();
  const pendingContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  const pendingPage = await pendingContext.newPage();

  await connectAndSignIn(adminPage, 'ada-access@yourschool.org', password, workspaceId);
  await expect(adminPage.locator('#header-auth-container')).toContainText('Admin', { timeout: 15_000 });

  await connectAndSignIn(pendingPage, 'pat-access@gmail.com', password, workspaceId);
  await expect(pendingPage.getByRole('heading', { name: 'Waiting for an admin to approve you' })).toBeVisible({ timeout: 15_000 });
  await expect(pendingPage.locator('#workspace-container')).toBeHidden();

  await expect(adminPage.getByRole('heading', { name: 'Access requests' })).toBeVisible({ timeout: 15_000 });
  await adminPage.getByRole('button', { name: 'Approve pat-access as Faculty' }).click();
  await expect(pendingPage.getByRole('heading', { name: 'All School Tasks' })).toBeVisible({ timeout: 15_000 });
  await expect(pendingPage.locator('#header-auth-container')).toContainText('Faculty');

  await adminContext.close();
  await pendingContext.close();
});
