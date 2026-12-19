import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { serviceWorkerHref } from '../../src/sw/register';

describe('serviceWorkerHref', () => {
  it('keeps the worker next to the app on a root host', () => {
    expect(serviceWorkerHref('https://school.web.app/')).toBe('https://school.web.app/sw.js');
    expect(serviceWorkerHref('http://127.0.0.1:4173/index.html')).toBe('http://127.0.0.1:4173/sw.js');
  });

  it('keeps the worker under the GitHub Pages project subpath', () => {
    expect(serviceWorkerHref('https://crumdev.github.io/taskflow-pro/')).toBe(
      'https://crumdev.github.io/taskflow-pro/sw.js',
    );
    expect(serviceWorkerHref('https://crumdev.github.io/taskflow-pro')).toBe(
      'https://crumdev.github.io/taskflow-pro/sw.js',
    );
    expect(serviceWorkerHref('https://crumdev.github.io/taskflow-pro/index.html')).toBe(
      'https://crumdev.github.io/taskflow-pro/sw.js',
    );
  });
});

describe('GitHub Pages workflow', () => {
  it('builds and deploys index.html and sw.js with the Pages actions on push to master', () => {
    const workflow = readFileSync('.github/workflows/pages.yml', 'utf8');
    expect(workflow).toContain('branches: [master]');
    expect(workflow).toContain('actions/configure-pages@');
    expect(workflow).toContain('actions/upload-pages-artifact@');
    expect(workflow).toContain('actions/deploy-pages@');
    expect(workflow).toContain('npm run build');
    expect(workflow).toContain('path: dist');
    expect(workflow).toMatch(/pages:\s*write/);
    expect(workflow).toMatch(/id-token:\s*write/);
  });

  it('bakes the Firebase web config from the FIREBASE_WEB_CONFIG repository variable when set', () => {
    const workflow = readFileSync('.github/workflows/pages.yml', 'utf8');
    expect(workflow).toContain('VITE_FIREBASE_CONFIG');
    expect(workflow).toContain('vars.FIREBASE_WEB_CONFIG');
  });
});
