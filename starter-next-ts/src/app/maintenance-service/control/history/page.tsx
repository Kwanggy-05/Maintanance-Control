import { CONFIG } from 'src/global-config';

import { HistoryView } from 'src/sections/maintenance-control/history-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ประวัติการซ่อม | Maintenance Service - ${CONFIG.appName}` };

export default function Page() {
  return <HistoryView />;
}
