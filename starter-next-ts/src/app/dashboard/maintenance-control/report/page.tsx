import { redirect } from 'next/navigation';

import { paths } from 'src/routes/paths';

// ----------------------------------------------------------------------

// Sidebar group "รายงาน" has no page of its own; open the first report.
export default function Page() {
  redirect(paths.dashboard.maintenanceControl.realtimeReport);
}
