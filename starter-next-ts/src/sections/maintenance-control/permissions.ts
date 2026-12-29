import type { McUser } from '../../lib/auth-types';

// ----------------------------------------------------------------------

type RoleUser = Pick<McUser, 'roles'>;

export type McRole = keyof McUser['roles'];

const MC_ROOT = '/dashboard/maintenance-control';
const TRACKING_PATH = `${MC_ROOT}/tracking`;
const OVERVIEW_PATH = `${MC_ROOT}/tracking/overview`;
export const CANCEL_REQUESTS_PATH = `${MC_ROOT}/tracking/cancel-requests`;
const MATERIAL_REQUEST_PATH = `${MC_ROOT}/material-request`;
const REPORT_PATH = `${MC_ROOT}/report`;
const REALTIME_REPORT_PATH = `${MC_ROOT}/report/realtime-report`;
const HISTORY_PATH = `${MC_ROOT}/report/history`;
const TV_REALTIME_PATH = `${MC_ROOT}/report/tv-realtime`;
const INTELLIGENCE_PATH = `${MC_ROOT}/report/intelligence`;
const BRANCH_ISSUE_PATH = `${MC_ROOT}/branch-issue`;
const SPARE_PARTS_PATH = `${MC_ROOT}/spare-parts`;
const MEMBERS_PATH = `${MC_ROOT}/members`;
const SETTINGS_PATH = `${MC_ROOT}/settings`;
const BACKUP_PATH = `${MC_ROOT}/backup`;

export const MC_ROLE_LABELS: Record<McRole, string> = {
  reporter: 'ผู้แจ้งซ่อม',
  technician: 'ช่างผู้ซ่อม',
  supervisor: 'Supervisor',
  admin: 'Admin',
};

const ALL_ROLES: McRole[] = ['reporter', 'technician', 'supervisor', 'admin'];
const OFFICE_ROLES: McRole[] = ['technician', 'supervisor', 'admin'];
const TECHNICIAN_ADMIN_ROLES: McRole[] = ['technician', 'admin'];
const ADMIN_ROLES: McRole[] = ['admin'];

function normalizePath(path: string) {
  const pathname = path.split('?')[0].replace(/\/+$/, '');
  return pathname || '/';
}

/**
 * The effective role for permission checks. Multi-role accounts follow the
 * highest role: admin > supervisor > technician > reporter.
 */
function effectiveRole(user: RoleUser | null | undefined): McRole | null {
  if (!user) return null;
  if (user.roles.admin) return 'admin';
  if (user.roles.supervisor) return 'supervisor';
  if (user.roles.technician) return 'technician';
  if (user.roles.reporter) return 'reporter';
  return null;
}

/** Roles allowed to open the page at this pathname. */
export function mcPageRoles(pathname: string): McRole[] {
  const path = normalizePath(pathname);
  if (
    path === MC_ROOT ||
    path === TRACKING_PATH ||
    path === '#new-ticket'
  ) {
    return [...ALL_ROLES];
  }
  if (path === OVERVIEW_PATH) return [...OFFICE_ROLES];
  if (
    path === MATERIAL_REQUEST_PATH ||
    path === REPORT_PATH ||
    path === REALTIME_REPORT_PATH ||
    path === TV_REALTIME_PATH ||
    path === INTELLIGENCE_PATH
  ) {
    return [...OFFICE_ROLES];
  }
  if (path === HISTORY_PATH || path === BRANCH_ISSUE_PATH) {
    return [...TECHNICIAN_ADMIN_ROLES];
  }
  if (
    path === CANCEL_REQUESTS_PATH ||
    path === SPARE_PARTS_PATH ||
    path === MEMBERS_PATH ||
    path === SETTINGS_PATH ||
    path === BACKUP_PATH
  ) {
    return [...ADMIN_ROLES];
  }
  return [...ADMIN_ROLES];
}

/** Header badge: every role the signed-in user has ticked, in a fixed order. */
export function mcUserRoleLabel(user: RoleUser | null | undefined): string {
  const labels = ALL_ROLES.filter((role) => user?.roles[role]).map(
    (role) => MC_ROLE_LABELS[role]
  );
  return labels.length ? `สิทธิ์: ${labels.join(' + ')}` : 'สิทธิ์: -';
}

/** Admin only: sees every Maintenance Control page. */
export function hasFullAccess(user: RoleUser | null | undefined): boolean {
  return effectiveRole(user) === 'admin';
}

export function isAdmin(user: RoleUser | null | undefined): boolean {
  return effectiveRole(user) === 'admin';
}

/** Supervisor/admin may approve, reject or issue material requests. */
export function canApproveMaterialRequests(user: RoleUser | null | undefined): boolean {
  const role = effectiveRole(user);
  return role === 'admin' || role === 'supervisor';
}

/** Technician/admin may create material requests. Supervisor cannot request parts. */
export function canCreateMaterialRequests(user: RoleUser | null | undefined): boolean {
  const role = effectiveRole(user);
  return role === 'admin' || role === 'technician';
}

/** Technician/admin may issue spare parts to branches. Supervisor cannot open this page. */
export function canIssueBranch(user: RoleUser | null | undefined): boolean {
  const role = effectiveRole(user);
  return role === 'admin' || role === 'technician';
}

/** Supervisor/admin may assign technicians to tickets. */
export function canAssignTickets(user: RoleUser | null | undefined): boolean {
  const role = effectiveRole(user);
  return role === 'admin' || role === 'supervisor';
}

/** Admin cancels a ticket at once. */
export function canCancelTicketDirectly(user: RoleUser | null | undefined): boolean {
  return effectiveRole(user) === 'admin';
}

/** Technician asks an admin to cancel a ticket. */
export function canRequestTicketCancel(user: RoleUser | null | undefined): boolean {
  return effectiveRole(user) === 'technician';
}

/** Admin sees and decides cancel requests. */
export function canViewCancelRequests(user: RoleUser | null | undefined): boolean {
  return effectiveRole(user) === 'admin';
}

/** Only admin approves or rejects a cancel request. */
export function canApproveCancelRequests(user: RoleUser | null | undefined): boolean {
  return effectiveRole(user) === 'admin';
}

/** Technician/admin may accept and update tickets. Supervisor only assigns. */
export function canHandleTickets(user: RoleUser | null | undefined): boolean {
  const role = effectiveRole(user);
  return role === 'admin' || role === 'technician';
}

/** Supervisor/admin may change how many people each team has. */
export function canEditManpower(user: RoleUser | null | undefined): boolean {
  const role = effectiveRole(user);
  return role === 'admin' || role === 'supervisor';
}

/** Path-based access used by the sidebar, page guards and tests. */
export function canAccessMcPath(user: RoleUser | null | undefined, path: string): boolean {
  const role = effectiveRole(user);
  if (!role) return false;
  return mcPageRoles(path).includes(role);
}

type MenuItem = { path: string; children?: MenuItem[] };

/**
 * The menu without the pages this user may not open. A group left with one page becomes
 * that page, so nobody has to open a group to find a single link.
 */
export function visibleMcMenu<T extends MenuItem>(
  user: RoleUser | null | undefined,
  items: T[]
): T[] {
  return items.flatMap((item) => {
    if (!item.children) return canAccessMcPath(user, item.path) ? [item] : [];
    const children = visibleMcMenu(user, item.children);
    if (children.length === 0) return [];
    if (children.length === 1) return [{ ...item, ...children[0], children: undefined }];
    // A group links to its own first page, which this user may not be allowed to open.
    const path = canAccessMcPath(user, item.path) ? item.path : children[0].path;
    return [{ ...item, path, children }];
  });
}
