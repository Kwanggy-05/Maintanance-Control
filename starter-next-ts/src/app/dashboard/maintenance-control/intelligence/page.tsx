import { CONFIG } from 'src/global-config';

import { IntelligenceView } from 'src/sections/maintenance-control/intelligence-view';
import {
  getIntelligenceData,
  requireFullAccessPage,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = {
  title: `Maintenance Intelligence | Maintenance Control - ${CONFIG.appName}`,
};

export default async function Page() {
  await requireFullAccessPage();
  const data = await getIntelligenceData();
  return <IntelligenceView data={data} />;
}
