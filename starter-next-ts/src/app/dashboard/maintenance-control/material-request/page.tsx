import { CONFIG } from 'src/global-config';

import { MaterialRequestView } from 'src/sections/maintenance-control/material-request-view';
import {
  getTickets,
  getSpareParts,
  requireStaffPage,
  getMaterialRequests,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `Material Request | Maintenance Control - ${CONFIG.appName}` };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ ticket?: string }>;
}) {
  await requireStaffPage();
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
