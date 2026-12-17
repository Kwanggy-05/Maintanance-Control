import { CONFIG } from 'src/global-config';

import { getTickets } from 'src/sections/maintenance-control/server-data';
import { TvRealtimeView } from 'src/sections/maintenance-control/tv-realtime-view';

// ----------------------------------------------------------------------

export const dynamic = 'force-dynamic';

export const metadata = { title: `TV Real-time | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const tickets = await getTickets();
  return <TvRealtimeView initialTickets={tickets} />;
}
