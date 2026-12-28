import { paths } from 'src/routes/paths';

import { CONFIG } from 'src/global-config';

import { RealtimeReportView } from 'src/sections/maintenance-control/realtime-report-view';
import {
  getJobReport,
  getAppSetting,
  getRealtimeReport,
  requirePageAccess,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `รายงาน Real-time | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  await requirePageAccess(paths.dashboard.maintenanceControl.realtimeReport);
  // This month in Thailand, as 2026-12.
  const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' })
    .format(new Date())
    .slice(0, 7);
  const [live, jobs, manpower] = await Promise.all([
    getRealtimeReport(month),
    getJobReport(),
    getAppSetting<{ techCount: number; asrsCount: number }>('manpower', {
      techCount: 2,
      asrsCount: 2,
    }),
  ]);
  return (
    <RealtimeReportView
      initialMonth={month}
      initialLive={live}
      initialJobs={jobs}
      initialManpower={manpower}
    />
  );
}
