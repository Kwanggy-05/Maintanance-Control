import { redirect } from 'next/navigation';

import { CONFIG } from 'src/global-config';
import { DashboardLayout } from 'src/layouts/dashboard';

import { getCurrentUserServer } from 'src/sections/maintenance-control/api-server';
import { McCurrentUserProvider } from 'src/sections/maintenance-control/context/current-user-context';

import { AuthGuard } from 'src/auth/guard';

// ----------------------------------------------------------------------

type Props = {
  children: React.ReactNode;
};

export default async function Layout({ children }: Props) {
  const user = await getCurrentUserServer();

  if (!CONFIG.auth.skip && !user) {
    redirect('/auth/jwt/sign-in');
  }

  const tree = (
    <McCurrentUserProvider initialUser={user}>
      <DashboardLayout>{children}</DashboardLayout>
    </McCurrentUserProvider>
  );

  if (CONFIG.auth.skip) {
    return tree;
  }

  return <AuthGuard>{tree}</AuthGuard>;
}
