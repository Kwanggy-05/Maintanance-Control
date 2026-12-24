import { redirect } from 'next/navigation';

import { paths } from 'src/routes/paths';

// ----------------------------------------------------------------------

// Moved under the "รายงาน" group; keep old links working.
export default function Page() {
  redirect(paths.dashboard.maintenanceControl.realtimeReport);
}
