import { CONFIG } from 'src/global-config';
import { checkDatabaseConnection } from 'src/lib/db';

import { OverviewView } from 'src/sections/maintenance-control/overview-view';
import { getTickets, getSpareParts } from 'src/sections/maintenance-control/server-data';

// ----------------------------------------------------------------------

export const metadata = { title: `ภาพรวมงานซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const [tickets, parts, dbConnected] = await Promise.all([
    getTickets().catch(() => []),
    getSpareParts().catch(() => []),
    checkDatabaseConnection(),
  ]);
  const lowStockCount = parts.filter((p) => p.stockQty <= p.reorderPoint).length;
  return (
    <OverviewView
      initialTickets={tickets}
      lowStockCount={lowStockCount}
      dbConnected={dbConnected}
    />
  );
}
