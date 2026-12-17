import { CONFIG } from 'src/global-config';

import { getIntelligenceData } from 'src/sections/maintenance-control/server-data';
import { IntelligenceView } from 'src/sections/maintenance-control/intelligence-view';

// ----------------------------------------------------------------------

export const metadata = {
  title: `Maintenance Intelligence | Maintenance Control - ${CONFIG.appName}`,
};

export default async function Page() {
  const data = await getIntelligenceData();
  return <IntelligenceView data={data} />;
}
