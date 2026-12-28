import { paths } from 'src/routes/paths';

import { CONFIG } from 'src/global-config';

import { HistoryView } from 'src/sections/maintenance-control/history-view';
import {
  getHistoryReport,
  requirePageAccess,
  getMaterialRequests,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `ประวัติการซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  await requirePageAccess(paths.dashboard.maintenanceControl.history);
  const [report, materialRequests] = await Promise.all([
    getHistoryReport(),
    getMaterialRequests(),
  ]);
  return <HistoryView initialReport={report} initialMaterialRequests={materialRequests} />;
}
