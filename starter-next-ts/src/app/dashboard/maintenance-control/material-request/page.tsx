import { CONFIG } from 'src/global-config';

import {
  getMaterialRequests,
  getSpareParts,
  getTickets,
} from 'src/sections/maintenance-control/server-data';
import { MaterialRequestView } from 'src/sections/maintenance-control/material-request-view';

// ----------------------------------------------------------------------

export const metadata = { title: `Material Request | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const [requests, tickets, parts] = await Promise.all([
    getMaterialRequests(),
    getTickets(),
    getSpareParts(),
  ]);
  return <MaterialRequestView initialRequests={requests} tickets={tickets} parts={parts} />;
}
