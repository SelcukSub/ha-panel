// Kiosk tablets cache index.html aggressively; the panel checks for a new build itself and reloads.
const CHECK_INTERVAL_MS = 5 * 60_000;

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export async function checkForUpdate(current: string, fetchFn: FetchFn = fetch): Promise<string | null> {
  try {
    const res = await fetchFn('./version.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const { build } = (await res.json()) as { build?: unknown };
    return typeof build === 'string' && build !== current ? build : null;
  } catch {
    return null;
  }
}

/** Same route, but a URL the WebView has never cached. */
export const freshUrl = (loc: Location, build: string) => `${loc.pathname}?v=${build}${loc.hash}`;

interface WatchOptions {
  fetchFn?: FetchFn;
  replace?: (url: string) => void;
}

export function watchForUpdates(current: string, { fetchFn = fetch, replace = (url) => location.replace(url) }: WatchOptions = {}): () => void {
  if (!current) return () => {};
  const check = () =>
    void checkForUpdate(current, fetchFn).then((build) => {
      if (build) replace(freshUrl(location, build));
    });
  // Fully may restart on a cached old index.html, so look for a newer build immediately too.
  check();
  const onVisible = () => { if (document.visibilityState === 'visible') check(); };
  const id = setInterval(check, CHECK_INTERVAL_MS);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    clearInterval(id);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
