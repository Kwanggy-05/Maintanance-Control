import { redirect } from 'next/navigation';

import { paths } from 'src/routes/paths';

// ----------------------------------------------------------------------

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Tracking moved to /tracking; old links (?tab=overview, ?ticket=..., ?status=...) keep working.
export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (key !== 'tab' && typeof value === 'string') query.set(key, value);
  });
  const search = query.toString();
  const base =
    params.tab === 'overview'
      ? paths.dashboard.maintenanceControl.overview
      : paths.dashboard.maintenanceControl.tracking;
  redirect(search ? `${base}?${search}` : base);
}
