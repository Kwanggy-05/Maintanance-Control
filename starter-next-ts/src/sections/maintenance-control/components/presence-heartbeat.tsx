'use client';

import { useEffect } from 'react';

// ----------------------------------------------------------------------

const HEARTBEAT_INTERVAL_MS = 30_000;
const HEARTBEAT_URL = '/api/auth/heartbeat';
const OFFLINE_URL = '/api/auth/offline';

export function McPresenceHeartbeat() {
  useEffect(() => {
    let stopped = false;

    const sendHeartbeat = () => {
      if (stopped) return;
      void fetch(HEARTBEAT_URL, {
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
      })
        .then((res) => {
          if (res.status === 401) stopped = true;
        })
        .catch(() => {});
    };

    const sendOffline = () => {
      navigator.sendBeacon?.(OFFLINE_URL);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') sendHeartbeat();
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) sendHeartbeat();
    };

    sendHeartbeat();
    const timer = window.setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', sendOffline);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', sendOffline);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, []);

  return null;
}
