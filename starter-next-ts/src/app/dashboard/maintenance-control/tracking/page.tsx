import { CONFIG } from 'src/global-config';

import { getTickets } from 'src/sections/maintenance-control/api-server';
import { RepairTicketsView } from 'src/sections/maintenance-control/repair-tickets/repair-tickets-view';

// ----------------------------------------------------------------------

export const metadata = {
  title: `ติดตามใบแจ้งซ่อม | Maintenance Control - ${CONFIG.appName}`,
};

export default async function Page() {
  const tickets = await getTickets();
  return <RepairTicketsView tab="tracking" initialTickets={tickets} />;
}
