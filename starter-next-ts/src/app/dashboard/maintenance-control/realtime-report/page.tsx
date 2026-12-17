import { CONFIG } from 'src/global-config';

import { RealtimeReportView } from 'src/sections/maintenance-control/realtime-report-view';
import {
  getTickets,
  getAppSetting,
} from 'src/sections/maintenance-control/server-data';

// ----------------------------------------------------------------------

export const metadata = { title: `รายงาน Real-time | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const [tickets, manpower] = await Promise.all([
    getTickets(),
    getAppSetting<{ techCount: number; asrsCount: number }>('manpower', {
      techCount: 2,
      asrsCount: 2,
    }),
  ]);
  return <RealtimeReportView initialTickets={tickets} initialManpower={manpower} />;
}
