import { CONFIG } from 'src/global-config';

import { CancelRequestsView } from 'src/sections/maintenance-control/cancel-requests-view';
import {
  getCancelRequests,
  requireFullAccessPage,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = {
  title: `คำขอยกเลิกใบงาน | Maintenance Control - ${CONFIG.appName}`,
};

export default async function Page() {
  await requireFullAccessPage();
  const requests = await getCancelRequests();
  return <CancelRequestsView initialRequests={requests} />;
}
