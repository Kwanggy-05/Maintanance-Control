import type { McUser } from '../../lib/auth-types';

// ----------------------------------------------------------------------

type RoleUser = Pick<McUser, 'roles'>;

export type McRole = keyof McUser['roles'];

const MC_ROOT = '/dashboard/maintenance-control';
const TRACKING_PATH = `${MC_ROOT}/tracking`;
const OVERVIEW_PATH = `${MC_ROOT}/tracking/overview`;
export const CANCEL_REQUESTS_PATH = `${MC_ROOT}/tracking/cancel-requests`;
const MATERIAL_REQUEST_PATH = `${MC_ROOT}/material-request`;

export const MC_ROLE_LABELS: Record<McRole, string> = {
  reporter: 'ผู้แจ้งซ่อม',
  technician: 'ช่างผู้ซ่อม',
  supervisor: 'Supervisor',
  admin: 'Admin',
};

const ALL_ROLES: McRole[] = ['reporter', 'technician', 'supervisor', 'admin'];

function normalizePath(path: string) {
  const pathname = path.split('?')[0].replace(/\/+$/, '');
  return pathname || '/';
}

/** Roles allowed to open the page at this pathname (shown in the page header badge). */
export function mcPageRoles(pathname: string): McRole[] {
  const path = normalizePath(pathname);
  if (
    path === MC_ROOT ||
    path === TRACKING_PATH ||
    path === OVERVIEW_PATH ||
    path === '#new-ticket'
  ) {
    return [...ALL_ROLES];
  }
  if (path === MATERIAL_REQUEST_PATH) return ['technician', 'supervisor', 'admin'];
  return ['supervisor', 'admin'];
}

export function mcPageRoleLabel(pathname: string): string {
  const labels = mcPageRoles(pathname).map((role) => MC_ROLE_LABELS[role]);
  return `สิทธิ์: ${labels.join(' + ')}`;
}

/** Supervisor or admin: sees every Maintenance Control page. */
export function hasFullAccess(user: RoleUser | null | undefined): boolean {
  return Boolean(user && (user.roles.supervisor || user.roles.admin));
}

/** Only supervisor/admin may approve, reject or issue material requests. */
export function canApproveMaterialRequests(user: RoleUser | null | undefined): boolean {
  return hasFullAccess(user);
}

/** Supervisor cancels a ticket at once, without a request. */
export function canCancelTicketDirectly(user: RoleUser | null | undefined): boolean {
  return Boolean(user?.roles.supervisor);
}

/** Technician or admin (not supervisor) must ask a supervisor to cancel a ticket. */
export function canRequestTicketCancel(user: RoleUser | null | undefined): boolean {
  return Boolean(
    user && !user.roles.supervisor && (user.roles.technician || user.roles.admin)
  );
}

/** Supervisor and admin see the cancel requests page. */
export function canViewCancelRequests(user: RoleUser | null | undefined): boolean {
  return hasFullAccess(user);
}

/** Only a supervisor approves or rejects a cancel request; admin only looks. */
export function canApproveCancelRequests(user: RoleUser | null | undefined): boolean {
  return Boolean(user?.roles.supervisor);
}

/** Technician, supervisor or admin may accept and update tickets. */
export function canHandleTickets(user: RoleUser | null | undefined): boolean {
  return Boolean(user && (user.roles.technician || hasFullAccess(user)));
}

/** Reporter: new ticket and tracking. Technician: also material request. */
export function canAccessMcPath(user: RoleUser | null | undefined, path: string): boolean {
  if (!user) return false;
  if (hasFullAccess(user)) return true;
  const pathname = normalizePath(path);
  if (
    pathname === '#new-ticket' ||
    pathname === MC_ROOT ||
    pathname === TRACKING_PATH ||
    pathname === OVERVIEW_PATH
  ) {
    return Boolean(user.roles.reporter || user.roles.technician);
  }
  if (pathname === MATERIAL_REQUEST_PATH) return Boolean(user.roles.technician);
  return false;
}
