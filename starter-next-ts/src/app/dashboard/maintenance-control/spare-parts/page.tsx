import { CONFIG } from 'src/global-config';

import { SparePartsView } from 'src/sections/maintenance-control/spare-parts-view';
import {
  getSpareParts,
  requireAdminPage,
  getStockMovements,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `คลังอะไหล่ | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  await requireAdminPage();
  const [parts, movements] = await Promise.all([getSpareParts(), getStockMovements()]);
  return <SparePartsView initialParts={parts} initialMovements={movements} />;
}
