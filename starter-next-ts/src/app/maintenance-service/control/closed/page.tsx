import { CONFIG } from 'src/global-config';

import { ClosedJobsView } from 'src/sections/maintenance-control/closed-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ปิดงานแล้ว | Maintenance Service - ${CONFIG.appName}` };

export default function Page() {
  return <ClosedJobsView />;
}
