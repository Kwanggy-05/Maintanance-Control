import { CONFIG } from 'src/global-config';

import { BranchIssueView } from 'src/sections/maintenance-control/branch-issue-view';
import { getBranchIssueInitialData } from 'src/sections/maintenance-control/server-data';

// ----------------------------------------------------------------------

export const metadata = { title: `สต๊อกเบิกจ่ายสาขา | Maintenance Control - ${CONFIG.appName}` };

export default async function Page() {
  const data = await getBranchIssueInitialData();
  return <BranchIssueView data={data} />;
}
