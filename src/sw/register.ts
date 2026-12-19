/** Resolve sw.js against the current app directory, including a Pages project subpath. */
export function serviceWorkerHref(pageUrl: string): string {
  const url = new URL(pageUrl);
  let directory = url.pathname;
  if (!directory.endsWith('/')) {
    const last = directory.split('/').pop() || '';
    directory = last.includes('.') ? directory.replace(/\/[^/]*$/, '/') || '/' : `${directory}/`;
  }
  return `${url.origin}${directory}sw.js`;
}
