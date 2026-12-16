import { CONFIG } from 'src/global-config';

import { MaterialRequestView } from 'src/sections/maintenance-control/material-request-view';

// ----------------------------------------------------------------------

export const metadata = { title: `Material Request | Maintenance Control - ${CONFIG.appName}` };

export default function Page() {
  return <MaterialRequestView />;
}
