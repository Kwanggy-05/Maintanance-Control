import { CONFIG } from 'src/global-config';

import { HistoryView } from 'src/sections/maintenance-control/history-view';
import { getTickets, getMaterialRequests } from 'src/sections/maintenance-control/server-data';

// ----------------------------------------------------------------------

export const metadata = { title: `ประวัติการซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const [tickets, materialRequests] = await Promise.all([getTickets(), getMaterialRequests()]);
  return <HistoryView initialTickets={tickets} initialMaterialRequests={materialRequests} />;
}
