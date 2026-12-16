import { CONFIG } from 'src/global-config';

import { BackupView } from 'src/sections/maintenance-control/backup-view';

// ----------------------------------------------------------------------

export const metadata = { title: `สำรองข้อมูล | Maintenance Control - ${CONFIG.appName}` };

export default function Page() {
  return <BackupView />;
}
