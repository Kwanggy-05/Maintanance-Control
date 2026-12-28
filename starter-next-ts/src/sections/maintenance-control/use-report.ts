import { useState, useEffect } from 'react';

import { apiFetch } from 'src/lib/api-client';

// ----------------------------------------------------------------------

/**
 * Keeps a report in step with its filters. `initial` is the answer for the first path, which the
 * page already loaded. While a new answer is on its way, or if it fails, the last one stays.
 */
export function useReport<T>(path: string, initial: T, delayMs = 0) {
  const [loaded, setLoaded] = useState({ path, data: initial });
  const [failedPath, setFailedPath] = useState<string | null>(null);

  useEffect(() => {
    if (loaded.path === path) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const data = await apiFetch<T>(path);
        if (active) {
          setLoaded({ path, data });
          setFailedPath(null);
        }
      } catch {
        if (active) setFailedPath(path);
      }
    }, delayMs);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [path, loaded.path, delayMs]);

  const failed = failedPath === path && loaded.path !== path;
  return { data: loaded.data, failed, loading: loaded.path !== path && !failed };
}
