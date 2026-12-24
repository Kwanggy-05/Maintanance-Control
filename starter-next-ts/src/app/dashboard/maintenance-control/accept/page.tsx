import { redirect } from 'next/navigation';

import { paths } from 'src/routes/paths';

// ----------------------------------------------------------------------

// The "รอช่างรับ" filter of the tracking page; keep old links working.
export default function Page() {
  redirect(`${paths.dashboard.maintenanceControl.tracking}?status=waiting`);
}
