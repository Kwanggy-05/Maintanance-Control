import { paths } from 'src/routes/paths';

import { CONFIG } from 'src/global-config';

import { IntelligenceView } from 'src/sections/maintenance-control/intelligence-view';
import {
  requirePageAccess,
  getIntelligenceData,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = {
  title: `Maintenance Intelligence | Maintenance Control - ${CONFIG.appName}`,
};

export default async function Page() {
  await requirePageAccess(paths.dashboard.maintenanceControl.intelligence);
  const data = await getIntelligenceData();
  return <IntelligenceView data={data} />;
}
