import { redirect } from 'next/navigation';

import { paths } from 'src/routes/paths';

// ----------------------------------------------------------------------

// Now the "รอช่างรับ" filter of the tracking tab; keep old links working.
export default function Page() {
  redirect(`${paths.dashboard.maintenanceControl.root}?tab=tracking&status=waiting`);
}
