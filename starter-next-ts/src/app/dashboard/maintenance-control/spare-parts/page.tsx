import { CONFIG } from 'src/global-config';

import { SparePartsView } from 'src/sections/maintenance-control/spare-parts-view';
import { getSpareParts, getStockMovements } from 'src/sections/maintenance-control/server-data';

// ----------------------------------------------------------------------

export const metadata = { title: `คลังอะไหล่ | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const [parts, movements] = await Promise.all([getSpareParts(), getStockMovements()]);
  return <SparePartsView initialParts={parts} initialMovements={movements} />;
}
