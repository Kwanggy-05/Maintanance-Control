import { CONFIG } from 'src/global-config';

import { OverviewView } from 'src/sections/maintenance-control/overview-view';
import {
  getTickets,
  getDbStatus,
  getSpareParts,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `ภาพรวมงานซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const [tickets, parts, dbStatus] = await Promise.all([
    getTickets().catch(() => []),
    getSpareParts().catch(() => []),
    getDbStatus().catch(() => ({ connected: false })),
  ]);
  const dbConnected = dbStatus.connected;
  const lowStockCount = parts.filter((p) => p.stockQty <= p.reorderPoint).length;
  return (
    <OverviewView
      initialTickets={tickets}
      lowStockCount={lowStockCount}
      dbConnected={dbConnected}
    />
  );
}
