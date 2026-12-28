import type { TicketStatus } from '../../theme';
import type { RepairTicket } from '../../mock-data';

// ----------------------------------------------------------------------

export type StatusGroup =
  | 'waiting'
  | 'repairing'
  | 'waiting_parts'
  | 'waiting_inspect'
  | 'pending_cancel'
  | 'closed'
  | 'cancelled';

export const STATUS_GROUPS: { key: StatusGroup; label: string }[] = [
  { key: 'waiting', label: 'รอช่างรับ' },
  { key: 'repairing', label: 'กำลังซ่อม' },
  { key: 'waiting_parts', label: 'รออะไหล่' },
  { key: 'waiting_inspect', label: 'รอตรวจรับ' },
  { key: 'pending_cancel', label: 'รออนุมัติยกเลิก' },
  { key: 'closed', label: 'ปิดงาน' },
  { key: 'cancelled', label: 'ยกเลิก' },
];

const GROUP_BY_STATUS: Record<TicketStatus, StatusGroup> = {
  waiting: 'waiting',
  accepted: 'repairing',
  repairing: 'repairing',
  waiting_vendor: 'repairing',
  waiting_parts: 'waiting_parts',
  done: 'waiting_inspect',
  need_replace: 'waiting_inspect',
  waiting_inspect: 'waiting_inspect',
  pending_cancel: 'pending_cancel',
  closed: 'closed',
  cancelled: 'cancelled',
};

/** Reads ?status=, which may hold any ticket status (old links) or a group. */
export function parseStatusGroup(value: string | null): StatusGroup | 'all' {
  return value && Object.hasOwn(GROUP_BY_STATUS, value)
    ? GROUP_BY_STATUS[value as TicketStatus]
    : 'all';
}

export const inGroup = (ticket: RepairTicket, group: StatusGroup | 'all') =>
  group === 'all' || GROUP_BY_STATUS[ticket.status] === group;

export function countByGroup(tickets: RepairTicket[]): Record<StatusGroup, number> {
  const counts: Record<StatusGroup, number> = {
    waiting: 0,
    repairing: 0,
    waiting_parts: 0,
    waiting_inspect: 0,
    pending_cancel: 0,
    closed: 0,
    cancelled: 0,
  };
  tickets.forEach((t) => {
    counts[GROUP_BY_STATUS[t.status]] += 1;
  });
  return counts;
}

/** The latest cancel request on a ticket, if any. */
export const latestCancelRequest = (ticket: RepairTicket) => ticket.cancelRequests?.at(-1);

/** Tickets the user asked to cancel, whatever the supervisor decided. */
export const hasCancelRequestBy = (ticket: RepairTicket, userId: string | null | undefined) =>
  Boolean(userId && ticket.cancelRequests?.some((r) => r.requestedById === userId));

export const isOpen = (ticket: RepairTicket) =>
  ticket.status !== 'closed' && ticket.status !== 'cancelled';

export const isOverdue = (ticket: RepairTicket) => isOpen(ticket) && ticket.durationHours > 48;

export const isCritical = (ticket: RepairTicket) =>
  isOpen(ticket) &&
  (isOverdue(ticket) ||
    Boolean(ticket.critical) ||
    ticket.urgency === 'เร่งด่วน' ||
    ticket.urgency === 'วิกฤต');

/** Open tickets ordered for action: critical first, then waiting the longest. */
export function prioritizePendingTickets(tickets: RepairTicket[]) {
  return tickets
    .filter(isOpen)
    .sort(
      (a, b) => Number(isCritical(b)) - Number(isCritical(a)) || b.durationHours - a.durationHours
    );
}

// ----------------------------------------------------------------------

export type TicketFilters = { search: string; section: string; category: string };

export const EMPTY_FILTERS: TicketFilters = { search: '', section: 'all', category: 'all' };

export function filterTickets(tickets: RepairTicket[], filters: TicketFilters) {
  const q = filters.search.trim().toLowerCase();
  return tickets.filter(
    (t) =>
      (filters.section === 'all' || t.section === filters.section) &&
      (filters.category === 'all' || t.category === filters.category) &&
      (!q || [t.id, t.issue, t.reporterName].some((text) => text.toLowerCase().includes(q)))
  );
}
