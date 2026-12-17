import { CONFIG } from 'src/global-config';

import { MaterialRequestView } from 'src/sections/maintenance-control/material-request-view';
import {
  getTickets,
  getSpareParts,
  getMaterialRequests,
} from 'src/sections/maintenance-control/server-data';

// ----------------------------------------------------------------------

export const metadata = { title: `Material Request | Maintenance Control - ${CONFIG.appName}` };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ ticket?: string }>;
}) {
  const params = await searchParams;
  const [requests, tickets, parts] = await Promise.all([
    getMaterialRequests(),
    getTickets(),
    getSpareParts(),
  ]);
  return (
    <MaterialRequestView
      initialRequests={requests}
      tickets={tickets}
      parts={parts}
      initialTicketNo={params.ticket}
    />
  );
}
