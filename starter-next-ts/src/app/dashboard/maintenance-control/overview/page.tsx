import { redirect } from 'next/navigation';

import { paths } from 'src/routes/paths';

// ----------------------------------------------------------------------

// Now a tab of ติดตามใบแจ้งซ่อม; keep old links working.
export default function Page() {
  redirect(`${paths.dashboard.maintenanceControl.root}?tab=overview`);
}
