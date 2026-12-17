import { CONFIG } from 'src/global-config';

import { getTickets } from 'src/sections/maintenance-control/server-data';
import { TrackingView } from 'src/sections/maintenance-control/tracking-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ติดตามใบแจ้งซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const tickets = await getTickets();
  return <TrackingView initialTickets={tickets} />;
}
