import { CONFIG } from 'src/global-config';

import { OverviewView } from 'src/sections/maintenance-control/overview-view';

// ----------------------------------------------------------------------

export const metadata = { title: `ภาพรวมงานซ่อม | Maintenance Control - ${CONFIG.appName}` };

export default function Page() {
  return <OverviewView />;
}
