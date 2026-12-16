import { CONFIG } from 'src/global-config';

import { IntelligenceView } from 'src/sections/maintenance-control/intelligence-view';

// ----------------------------------------------------------------------

export const metadata = {
  title: `Maintenance Intelligence | Maintenance Control - ${CONFIG.appName}`,
};

export default function Page() {
  return <IntelligenceView />;
}
