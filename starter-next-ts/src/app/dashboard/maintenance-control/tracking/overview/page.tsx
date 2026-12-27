import { paths } from 'src/routes/paths';

import { CONFIG } from 'src/global-config';

import { RepairTicketsView } from 'src/sections/maintenance-control/repair-tickets/repair-tickets-view';
import {
  getTickets,
  getDbStatus,
  getSpareParts,
  requirePageAccess,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = {
  title: `ภาพรวมงานซ่อม | Maintenance Control - ${CONFIG.appName}`,
};

export default async function Page() {
  await requirePageAccess(paths.dashboard.maintenanceControl.overview);
  const [tickets, parts, dbStatus] = await Promise.all([
    getTickets(),
    getSpareParts().catch(() => []),
    getDbStatus().catch(() => ({ connected: false })),
  ]);
  return (
    <RepairTicketsView
      tab="overview"
      initialTickets={tickets}
      lowStockCount={parts.filter((p) => p.stockQty <= p.reorderPoint).length}
      dbConnected={dbStatus.connected}
    />
  );
}
