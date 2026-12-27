import { paths } from 'src/routes/paths';

import { CONFIG } from 'src/global-config';

import { TvRealtimeView } from 'src/sections/maintenance-control/tv-realtime-view';
import {
  getTickets,
  requirePageAccess,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const dynamic = 'force-dynamic';

export const metadata = { title: `TV Real-time | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  await requirePageAccess(paths.dashboard.maintenanceControl.tvRealtime);
  const tickets = await getTickets();
  return <TvRealtimeView initialTickets={tickets} />;
}
