import { CONFIG } from 'src/global-config';

import { RealtimeReportView } from 'src/sections/maintenance-control/realtime-report-view';

// ----------------------------------------------------------------------

export const metadata = { title: `รายงาน Real-time | Maintenance Service - ${CONFIG.appName}` };

export default function Page() {
  return <RealtimeReportView />;
}
