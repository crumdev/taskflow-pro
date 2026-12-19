import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_WORKSPACE_ID,
  firebaseInitUrl,
  parseFirebaseConfig,
  resolveFirebaseConfig,
  resolveWorkspaceId,
} from '../../src/firebase/config';

const HOSTED = {
  apiKey: 'hosted-key',
  authDomain: 'hosted.firebaseapp.com',
  projectId: 'hosted-project',
  storageBucket: 'hosted.firebasestorage.app',
  messagingSenderId: '111',
};

const BAKED = {
  apiKey: 'baked-key',
  authDomain: 'baked.firebaseapp.com',
  projectId: 'baked-project',
  appId: '1:222:web:abc',
};

const LOCAL = {
  apiKey: 'local-key',
  projectId: 'local-project',
};

describe('firebaseInitUrl', () => {
  it('resolves init.json from the site root on Firebase Hosting', () => {
    expect(firebaseInitUrl('https://taskflow-pro-8cdb4.web.app/')).toBe(
      'https://taskflow-pro-8cdb4.web.app/__/firebase/init.json',
    );
    expect(firebaseInitUrl('https://taskflow-pro-8cdb4.firebaseapp.com/index.html')).toBe(
      'https://taskflow-pro-8cdb4.firebaseapp.com/__/firebase/init.json',
    );
  });

  it('still uses the origin root on a GitHub Pages project subpath', () => {
    expect(firebaseInitUrl('https://crumdev.github.io/taskflow-pro/')).toBe(
      'https://crumdev.github.io/__/firebase/init.json',
    );
    expect(firebaseInitUrl('https://crumdev.github.io/taskflow-pro')).toBe(
      'https://crumdev.github.io/__/firebase/init.json',
    );
  });
});

describe('parseFirebaseConfig', () => {
  it('accepts Hosting init.json that has no appId', () => {
    expect(parseFirebaseConfig(HOSTED)).toEqual(HOSTED);
  });

  it('rejects the sample template and incomplete objects', () => {
    expect(parseFirebaseConfig({ apiKey: 'AIzaSyYourApiKeyHere', projectId: 'demo' })).toBeNull();
    expect(parseFirebaseConfig({ apiKey: 'real-key' })).toBeNull();
    expect(parseFirebaseConfig('not-json')).toBeNull();
  });
});

describe('resolveFirebaseConfig', () => {
  it('prefers a pasted local config over Hosting init.json and a baked config', async () => {
    const fetchInit = vi.fn(async () => ({ ok: true, json: async () => HOSTED }));
    const resolved = await resolveFirebaseConfig({
      localRaw: JSON.stringify(LOCAL),
      bakedRaw: JSON.stringify(BAKED),
      pageUrl: 'https://school.web.app/',
      fetchInit,
    });
    expect(resolved).toEqual({ config: LOCAL, source: 'local' });
    expect(fetchInit).not.toHaveBeenCalled();
  });

  it('uses Hosting init.json before a baked config', async () => {
    const fetchInit = vi.fn(async (url: string) => {
      expect(url).toBe('https://school.web.app/__/firebase/init.json');
      return { ok: true, json: async () => HOSTED };
    });
    const resolved = await resolveFirebaseConfig({
      localRaw: null,
      bakedRaw: JSON.stringify(BAKED),
      pageUrl: 'https://school.web.app/',
      fetchInit,
    });
    expect(resolved).toEqual({ config: HOSTED, source: 'init' });
  });

  it('uses the baked config when init.json is missing', async () => {
    const resolved = await resolveFirebaseConfig({
      localRaw: null,
      bakedRaw: JSON.stringify(BAKED),
      pageUrl: 'https://crumdev.github.io/taskflow-pro/',
      fetchInit: async () => ({ ok: false, json: async () => ({}) }),
    });
    expect(resolved).toEqual({ config: BAKED, source: 'baked' });
  });

  it('falls back to demo mode when init.json 404s or the network fails', async () => {
    const missing = await resolveFirebaseConfig({
      localRaw: null,
      bakedRaw: '',
      pageUrl: 'http://127.0.0.1:4173/',
      fetchInit: async () => ({ ok: false, json: async () => ({}) }),
    });
    expect(missing).toEqual({ config: null, source: 'none' });

    const offline = await resolveFirebaseConfig({
      localRaw: null,
      bakedRaw: undefined,
      pageUrl: 'http://127.0.0.1:4173/',
      fetchInit: async () => {
        throw new Error('offline');
      },
    });
    expect(offline).toEqual({ config: null, source: 'none' });
  });
});

describe('workspace defaults', () => {
  it('uses one shared default workspace id when nobody saved a custom id', () => {
    expect(DEFAULT_WORKSPACE_ID).toBe('default-school');
    expect(resolveWorkspaceId(null)).toBe('default-school');
    expect(resolveWorkspaceId('')).toBe('default-school');
    expect(resolveWorkspaceId('  oakridge-main  ')).toBe('oakridge-main');
  });
});
