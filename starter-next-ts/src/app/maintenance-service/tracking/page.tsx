import { CONFIG } from 'src/global-config';

import { TrackingView } from 'src/sections/maintenance-service/tracking-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ติดตามสถานะงานซ่อม | Maintenance Service - ${CONFIG.appName}` };

export default function Page() {
  return <TrackingView />;
}
