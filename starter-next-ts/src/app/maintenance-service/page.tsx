import { CONFIG } from 'src/global-config';

import { ReportView } from 'src/sections/maintenance-service/report-view';

// ----------------------------------------------------------------------

export const metadata = { title: `แจ้งซ่อมใหม่ | Maintenance Service - ${CONFIG.appName}` };

export default function Page() {
  return <ReportView />;
}
