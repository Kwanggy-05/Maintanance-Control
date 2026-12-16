import { CONFIG } from 'src/global-config';

import { TrackingView } from 'src/sections/maintenance-control/tracking-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ติดตามใบแจ้งซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default function Page() {
  return <TrackingView />;
}
