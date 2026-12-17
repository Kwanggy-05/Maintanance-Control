import { CONFIG } from 'src/global-config';

import { getSpareParts, getTickets } from 'src/sections/maintenance-control/server-data';
import { OverviewView } from 'src/sections/maintenance-control/overview-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ภาพรวมงานซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const [tickets, parts] = await Promise.all([getTickets(), getSpareParts()]);
  const lowStockCount = parts.filter((p) => p.stockQty <= p.reorderPoint).length;
  return <OverviewView initialTickets={tickets} lowStockCount={lowStockCount} />;
}
