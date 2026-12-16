import { CONFIG } from 'src/global-config';

import { SignUpView } from 'src/sections/maintenance-service/sign-up-view';

// ----------------------------------------------------------------------

export const metadata = { title: `สมัครบัญชีช่าง | Maintenance Service - ${CONFIG.appName}` };

export default function Page() {
  return <SignUpView />;
}
