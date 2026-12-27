import { paths } from 'src/routes/paths';

import { CONFIG } from 'src/global-config';

import { BranchIssueView } from 'src/sections/maintenance-control/branch-issue-view';
import {
  requirePageAccess,
  getBranchIssueInitialData,
} from 'src/sections/maintenance-control/api-server';

// ----------------------------------------------------------------------

export const metadata = { title: `สต๊อกเบิกจ่ายสาขา | Maintenance Control - ${CONFIG.appName}` };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ doc?: string }>;
}) {
  await requirePageAccess(paths.dashboard.maintenanceControl.branchIssue);
  const data = await getBranchIssueInitialData();
  const params = await searchParams;
  return <BranchIssueView data={data} focusDocId={params.doc} />;
}
