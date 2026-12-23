import type { NotificationItem } from './types';

export function notificationHref(
  item: Pick<NotificationItem, 'refType' | 'refId'>
): string | null {
  if (item.refType !== 'ticket' || !item.refId) return null;
  return `/dashboard/maintenance-control?tab=tracking&ticket=${encodeURIComponent(item.refId)}`;
}
