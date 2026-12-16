import { CONFIG } from 'src/global-config';

import { BranchIssueView } from 'src/sections/maintenance-control/branch-issue-view';

// ----------------------------------------------------------------------

export const metadata = { title: `เบิกอะไหล่จ่ายสาขา | Maintenance Service - ${CONFIG.appName}` };

export default function Page() {
  return <BranchIssueView />;
}
