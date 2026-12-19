import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const dist = path.resolve('..', 'dist');

function startSubpathServer() {
  const server = createServer((req, res) => {
    const url = req.url || '/';
    if (url === '/taskflow-pro') {
      res.writeHead(302, { Location: '/taskflow-pro/' });
      res.end();
      return;
    }
    if (url === '/taskflow-pro/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(readFileSync(path.join(dist, 'index.html')));
      return;
    }
    if (url === '/taskflow-pro/sw.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      res.end(readFileSync(path.join(dist, 'sw.js')));
      return;
    }
    res.writeHead(404);
    res.end('missing');
  });
  return new Promise<{ origin: string; close: () => Promise<void> }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({
        origin: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

test('loads the local demo under the /taskflow-pro/ Pages subpath and registers sw.js there', async ({ page }) => {
  const server = await startSubpathServer();
  try {
    await page.goto(`${server.origin}/taskflow-pro/`);
    await expect(page.getByRole('heading', { name: 'All School Tasks' })).toBeVisible();
    await expect(page.getByText('Finalize Fall Semester Bell Schedule & Duty Roster')).toBeVisible();
    await expect(page.locator('#topbar-sync-label')).toHaveText('Demo Mode');

    const registration = await page.evaluate(async () => {
      const ready = await navigator.serviceWorker.ready;
      return {
        scope: ready.scope,
        script: ready.active?.scriptURL || '',
      };
    });
    expect(registration.scope).toBe(`${server.origin}/taskflow-pro/`);
    expect(registration.script).toBe(`${server.origin}/taskflow-pro/sw.js`);

    await page.goto(`${server.origin}/taskflow-pro`);
    await expect(page.getByRole('heading', { name: 'All School Tasks' })).toBeVisible();
    const bare = await page.evaluate(async () => {
      const ready = await navigator.serviceWorker.ready;
      return ready.active?.scriptURL || '';
    });
    expect(bare).toBe(`${server.origin}/taskflow-pro/sw.js`);
  } finally {
    await server.close();
  }
});
