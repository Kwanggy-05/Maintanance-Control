import { CONFIG } from 'src/global-config';

import { getTickets } from 'src/sections/maintenance-control/server-data';
import { AcceptJobView } from 'src/sections/maintenance-control/accept-view';

// ----------------------------------------------------------------------

export const metadata = { title: `รับงานซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const tickets = await getTickets();
  return <AcceptJobView initialTickets={tickets} />;
}
