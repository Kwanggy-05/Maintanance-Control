import { useState, useEffect } from 'react';

import { apiFetch } from 'src/lib/api-client';

// ----------------------------------------------------------------------

type Options = {
  /** Waits this long after a filter changes before asking. */
  delayMs?: number;
  /** Asks again this often, while the page is in view. */
  refreshMs?: number;
};

/**
 * Keeps a report in step with its filters. `initial` is the answer for the first path, which the
 * page already loaded. While a new answer is on its way, or if it fails, the last one stays.
 */
export function useReport<T>(path: string, initial: T, { delayMs = 0, refreshMs }: Options = {}) {
  const [loaded, setLoaded] = useState({ path, data: initial });
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  // Not on the server, where the clock would differ from the one in the browser.
  useEffect(() => setUpdatedAt(new Date()), []);

  useEffect(() => {
    let active = true;
    let asking = false;

    const load = async () => {
      if (asking) return;
      asking = true;
      try {
        const data = await apiFetch<T>(path);
        if (active) {
          setLoaded({ path, data });
          setFailedPath(null);
          setUpdatedAt(new Date());
        }
      } catch {
        if (active) setFailedPath(path);
      } finally {
        asking = false;
      }
    };

    const first = loaded.path === path ? undefined : setTimeout(load, delayMs);
    const refresh = () => {
      if (document.visibilityState === 'visible') load();
    };
    const timer = refreshMs ? setInterval(refresh, refreshMs) : undefined;
    if (refreshMs) document.addEventListener('visibilitychange', refresh);

    return () => {
      active = false;
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [path, loaded.path, delayMs, refreshMs]);

  // A refresh that fails keeps numbers that are still right for these filters, only older.
  const failed = failedPath === path && loaded.path !== path;
  return { data: loaded.data, updatedAt, failed, loading: loaded.path !== path && !failed };
}
