import { CONFIG } from 'src/global-config';

import { SparePartsView } from 'src/sections/maintenance-control/spare-parts-view';

// ----------------------------------------------------------------------

export const metadata = { title: `คลังอะไหล่ | Maintenance Control - ${CONFIG.appName}` };

export default function Page() {
  return <SparePartsView />;
}
