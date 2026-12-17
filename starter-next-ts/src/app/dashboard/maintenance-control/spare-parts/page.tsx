import { CONFIG } from 'src/global-config';

import { SparePartsView } from 'src/sections/maintenance-control/spare-parts-view';
import {
  getMasterData,
  getSpareParts,
  getStockMovements,
} from 'src/sections/maintenance-control/server-data';

// ----------------------------------------------------------------------

export const metadata = { title: `คลังอะไหล่ | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const [parts, movements, masterData] = await Promise.all([
    getSpareParts(),
    getStockMovements(),
    getMasterData(),
  ]);
  const categories = masterData
    .filter((m) => m.group === 'ประเภทอะไหล่')
    .map((m) => ({ id: m.id, code: m.code, name: m.name }));
  return (
    <SparePartsView
      initialParts={parts}
      initialMovements={movements}
      categories={categories}
    />
  );
}
