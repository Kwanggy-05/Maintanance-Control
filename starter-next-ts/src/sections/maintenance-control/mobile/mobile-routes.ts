import { paths } from 'src/routes/paths';

// ----------------------------------------------------------------------

const MOBILE_READY_PATHS = [
  paths.dashboard.maintenanceControl.tracking,
  paths.dashboard.maintenanceControl.overview,
  paths.dashboard.maintenanceControl.realtimeReport,
  paths.dashboard.maintenanceControl.history,
  paths.dashboard.maintenanceControl.tvRealtime,
  paths.dashboard.maintenanceControl.intelligence,
];

/** Routes covered by the mobile mockup for daily repair work + reports. */
export function isMcMobileReadyPath(pathname: string | null | undefined) {
  if (!pathname) return false;
  const normalized = pathname.replace(/\/+$/, '');
  return MOBILE_READY_PATHS.some(
    (path) => normalized === path || normalized.startsWith(`${path}/`)
  );
}
