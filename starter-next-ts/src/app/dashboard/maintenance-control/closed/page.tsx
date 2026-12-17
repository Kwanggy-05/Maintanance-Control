import { CONFIG } from 'src/global-config';

import { getTickets } from 'src/sections/maintenance-control/server-data';
import { ClosedJobsView } from 'src/sections/maintenance-control/closed-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ปิดงานแล้ว | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const tickets = await getTickets();
  return <ClosedJobsView initialTickets={tickets} />;
}
