import { CONFIG } from 'src/global-config';

import { getTickets } from 'src/sections/maintenance-control/server-data';
import { TrackingView } from 'src/sections/maintenance-control/tracking-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ติดตามใบแจ้งซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const [tickets, params] = await Promise.all([getTickets(), searchParams]);
  const statusParam = params.status;
  const initialStatus = Array.isArray(statusParam) ? statusParam[0] : statusParam;
  return <TrackingView initialTickets={tickets} initialStatus={initialStatus} />;
}
