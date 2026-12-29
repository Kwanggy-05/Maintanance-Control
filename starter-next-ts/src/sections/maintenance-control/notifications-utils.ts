import type { NotificationItem } from './types';

const branchIssuePath = '/dashboard/maintenance-control/branch-issue';
const materialRequestPath = '/dashboard/maintenance-control/material-request';

export function notificationHref(
  item: Pick<NotificationItem, 'refType' | 'refId'> & Partial<Pick<NotificationItem, 'type'>>
): string | null {
  // These name the ticket, but are decided on and followed up on the request page.
  if (item.type === 'material_request') return materialRequestPath;
  if (!item.refId) return null;
  if (item.refType === 'ticket') {
    return `/dashboard/maintenance-control/tracking?ticket=${encodeURIComponent(item.refId)}`;
  }
  if (item.refType === 'stock_transfer' || item.refType === 'stock_return') {
    return `${branchIssuePath}?doc=${encodeURIComponent(item.refId)}`;
  }
  return null;
}
