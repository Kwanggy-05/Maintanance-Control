import { CONFIG } from 'src/global-config';

import { BranchIssueView } from 'src/sections/maintenance-control/branch-issue-view';
import {
  requireFullAccessPage,
  getBranchIssueInitialData,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `สต๊อกเบิกจ่ายสาขา | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  await requireFullAccessPage();
  const data = await getBranchIssueInitialData();
  return <BranchIssueView data={data} />;
}
