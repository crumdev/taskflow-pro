import { describe, expect, it } from 'vitest';
import {
  NETWORK_TIMEOUT_MS,
  isAuthOrCdnRequest,
  shouldFallbackToAppShell,
  shouldHandleRequest,
} from '../../src/sw/fetch-policy';

describe('service worker fetch policy', () => {
  it('uses a network timeout of about 3 seconds', () => {
    expect(NETWORK_TIMEOUT_MS).toBe(3000);
  });

  it('handles same-origin GET navigations and the app shell', () => {
    expect(shouldHandleRequest({
      method: 'GET',
      url: 'https://school.web.app/',
      origin: 'https://school.web.app',
    })).toBe(true);
    expect(shouldHandleRequest({
      method: 'GET',
      url: 'https://crumdev.github.io/taskflow-pro/index.html',
      origin: 'https://crumdev.github.io',
    })).toBe(true);
  });

  it('does not intercept Firebase, Google CDN, or auth requests', () => {
    const origin = 'https://school.web.app';
    const skipped = [
      'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js',
      'https://www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig',
      'https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp',
      'https://securetoken.googleapis.com/v1/token',
      'https://firestore.googleapis.com/v1/projects/demo/databases/(default)/documents',
      'https://school.firebaseapp.com/__/auth/handler',
      'https://accounts.google.com/o/oauth2/v2/auth',
      'https://apis.google.com/js/api.js',
    ];
    for (const url of skipped) {
      expect(isAuthOrCdnRequest(url)).toBe(true);
      expect(shouldHandleRequest({ method: 'GET', url, origin })).toBe(false);
    }
  });

  it('handles the Hosting init.json request so it can be cached network-first', () => {
    expect(shouldHandleRequest({
      method: 'GET',
      url: 'https://school.web.app/__/firebase/init.json',
      origin: 'https://school.web.app',
    })).toBe(true);
  });

  it('falls back to the cached app shell only for document navigations', () => {
    expect(shouldFallbackToAppShell({ mode: 'navigate', destination: 'document' })).toBe(true);
    expect(shouldFallbackToAppShell({ mode: 'cors', destination: '' })).toBe(false);
    expect(shouldFallbackToAppShell({ mode: 'same-origin', destination: '' })).toBe(false);
  });

  it('ignores non-GET requests', () => {
    expect(shouldHandleRequest({
      method: 'POST',
      url: 'https://school.web.app/',
      origin: 'https://school.web.app',
    })).toBe(false);
  });
});
