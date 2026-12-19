/// <reference lib="webworker" />
import { NETWORK_TIMEOUT_MS, shouldFallbackToAppShell, shouldHandleRequest } from './sw/fetch-policy';

declare const self: ServiceWorkerGlobalScope;

const CACHE_NAME = 'taskflow-shell-v1';

function scopeUrl(path: string): string {
  return new URL(path, self.registration.scope).href;
}

async function cacheAppShell(): Promise<void> {
  const cache = await caches.open(CACHE_NAME);
  const urls = [self.registration.scope, scopeUrl('./'), scopeUrl('./index.html'), scopeUrl('./sw.js')];
  await Promise.all(urls.map(async (url) => {
    try {
      await cache.add(url);
    } catch {
      // A missing optional path should not block the worker.
    }
  }));
}

async function fetchWithTimeout(request: Request, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(new Request(request, { signal: controller.signal }));
  } finally {
    clearTimeout(timer);
  }
}

async function networkFirst(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
    if (response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (shouldFallbackToAppShell({ mode: request.mode, destination: request.destination })) {
      const shell = await cache.match(scopeUrl('./'))
        || await cache.match(scopeUrl('./index.html'))
        || await cache.match(self.registration.scope);
      if (shell) return shell;
    }
    return new Response('Offline', { status: 503, statusText: 'Offline' });
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await cacheAppShell();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (!shouldHandleRequest({
    method: request.method,
    url: request.url,
    origin: self.location.origin,
  })) {
    return;
  }
  event.respondWith(networkFirst(request));
});

export { networkFirst };
