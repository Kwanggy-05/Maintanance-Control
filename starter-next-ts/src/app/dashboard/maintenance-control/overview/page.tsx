import { redirect } from 'next/navigation';

import { paths } from 'src/routes/paths';

// ----------------------------------------------------------------------

// Now under the "ติดตามใบแจ้งซ่อม" group; keep old links working.
export default function Page() {
  redirect(paths.dashboard.maintenanceControl.overview);
}
