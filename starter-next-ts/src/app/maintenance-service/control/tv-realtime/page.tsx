import { CONFIG } from 'src/global-config';

import { TvRealtimeView } from 'src/sections/maintenance-control/tv-realtime-view';

// ----------------------------------------------------------------------

export const metadata = { title: `TV Real-time | Maintenance Service - ${CONFIG.appName}` };

export default function Page() {
  return <TvRealtimeView />;
}
