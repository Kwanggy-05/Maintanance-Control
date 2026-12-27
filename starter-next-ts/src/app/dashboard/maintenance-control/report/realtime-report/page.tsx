import { paths } from 'src/routes/paths';

import { CONFIG } from 'src/global-config';

import { RealtimeReportView } from 'src/sections/maintenance-control/realtime-report-view';
import {
  getTickets,
  getAppSetting,
  requirePageAccess,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `รายงาน Real-time | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  await requirePageAccess(paths.dashboard.maintenanceControl.realtimeReport);
  const [tickets, manpower] = await Promise.all([
    getTickets(),
    getAppSetting<{ techCount: number; asrsCount: number }>('manpower', {
      techCount: 2,
      asrsCount: 2,
    }),
  ]);
  return <RealtimeReportView initialTickets={tickets} initialManpower={manpower} />;
}
