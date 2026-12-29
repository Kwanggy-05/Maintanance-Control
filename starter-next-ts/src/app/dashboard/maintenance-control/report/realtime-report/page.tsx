import { paths } from 'src/routes/paths';

import { CONFIG } from 'src/global-config';

import { RealtimeReportView } from 'src/sections/maintenance-control/realtime-report-view';
import {
  getJobReport,
  getAppSetting,
  requirePageAccess,
} from 'src/sections/maintenance-control/api-server';
import {
  jobReportQuery,
  defaultReportFilters,
} from 'src/sections/maintenance-control/report-export/report-format';

// ----------------------------------------------------------------------

export const metadata = { title: `รายงาน Real-time | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  await requirePageAccess(paths.dashboard.maintenanceControl.realtimeReport);
  // Today in Thailand, as 2026-12-31.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
  const { techCount, asrsCount } = await getAppSetting('manpower', { techCount: 2, asrsCount: 2 });
  const filters = defaultReportFilters(today);
  const report = await getJobReport({ ...jobReportQuery(filters), techCount, asrsCount });
  return (
    <RealtimeReportView
      initialFilters={filters}
      initialReport={report}
      initialManpower={{ techCount, asrsCount }}
    />
  );
}
