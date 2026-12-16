import { CONFIG } from 'src/global-config';

import { AcceptJobView } from 'src/sections/maintenance-control/accept-view';

// ----------------------------------------------------------------------

export const metadata = { title: `รับงานซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default function Page() {
  return <AcceptJobView />;
}
