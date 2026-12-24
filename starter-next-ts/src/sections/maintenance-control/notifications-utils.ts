import type { NotificationItem } from './types';

const branchIssuePath = '/dashboard/maintenance-control/branch-issue';

export function notificationHref(
  item: Pick<NotificationItem, 'refType' | 'refId'>
): string | null {
  if (!item.refId) return null;
  if (item.refType === 'ticket') {
    return `/dashboard/maintenance-control/tracking?ticket=${encodeURIComponent(item.refId)}`;
  }
  if (item.refType === 'stock_transfer' || item.refType === 'stock_return') {
    return `${branchIssuePath}?doc=${encodeURIComponent(item.refId)}`;
  }
  return null;
}
