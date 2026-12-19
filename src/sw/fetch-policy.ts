export const NETWORK_TIMEOUT_MS = 3000;

const AUTH_OR_CDN_HOSTS = [
  'gstatic.com',
  'googleapis.com',
  'google.com',
  'firebaseapp.com',
  'firebaseio.com',
  'firebasestorage.app',
  'googleusercontent.com',
];

export function isAuthOrCdnRequest(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return AUTH_OR_CDN_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}

export function shouldHandleRequest(input: { method: string; url: string; origin: string }): boolean {
  if (input.method.toUpperCase() !== 'GET') return false;
  if (isAuthOrCdnRequest(input.url)) return false;
  try {
    return new URL(input.url).origin === input.origin;
  } catch {
    return false;
  }
}
