import type { RepairTicket } from '../mock-data';

// ----------------------------------------------------------------------

export type SectionKey = 'all' | 'maint' | 'asrs';

export type ExportPeriod = 'all' | 'monthly' | 'range';

export type ReportFilters = {
  period: ExportPeriod;
  month: string;
  from: string;
  to: string;
  section: SectionKey;
  status: 'all' | RepairTicket['status'];
  category: string;
};

export type Manpower = { techCount: number; asrsCount: number };

export const CATEGORY_COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#eab308', '#8b5cf6', '#ef4444'];

export const REPORT_SECTION_OPTIONS: { value: SectionKey; label: string }[] = [
  { value: 'all', label: 'รวมทั้งแผนกเทคนิค' },
  { value: 'maint', label: 'ส่วนงานซ่อมบำรุงเทคนิค' },
  { value: 'asrs', label: 'ส่วนงาน Support ASRS' },
];

export const REPORT_SECTION_NAMES: Record<'maint' | 'asrs', string> = {
  maint: 'ส่วนงานซ่อมบำรุงเทคนิค',
  asrs: 'ส่วนงาน Support ASRS',
};

export const STATUS_LABELS: Record<RepairTicket['status'], string> = {
  waiting: 'รอช่างรับ',
  accepted: 'รับงาน',
  repairing: 'อยู่ระหว่างการดำเนินการซ่อม',
  waiting_parts: 'รออะไหล่',
  waiting_vendor: 'ประสานงานผู้รับเหมาภายนอก',
  done: 'ดำเนินการซ่อมเรียบร้อย',
  need_replace: 'ต้องเปลี่ยนใหม่',
  waiting_inspect: 'รอตรวจรับ',
  closed: 'ปิดงาน',
  cancelled: 'ยกเลิกงาน',
};

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const WEEKLY_BUCKETS: { label: string; from: number; to: number }[] = [
  { label: 'สัปดาห์ 1', from: 1, to: 7 },
  { label: 'สัปดาห์ 2', from: 8, to: 14 },
  { label: 'สัปดาห์ 3', from: 15, to: 21 },
  { label: 'สัปดาห์ 4', from: 22, to: 28 },
  { label: 'สัปดาห์ 5', from: 29, to: 31 },
];

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

function pad2(value: number) {
  return String(value).padStart(2, '0');
}

function breakDownMonth(ym: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { year, month, lastDay };
}

export function parseTicketDate(value: string) {
  if (!value) return null;
  const [datePart] = value.split(' ');
  if (!datePart) return null;
  const [day, month, year] = datePart.split('/').map(Number);
  if (!day || !month || !year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const gregorianYear = year - 543;
  const monthKey = `${gregorianYear}-${pad2(month)}`;
  return {
    day,
    month,
    year,
    monthKey,
    isoDate: `${monthKey}-${pad2(day)}`,
  };
}

export function formatThaiMonth(ym: string) {
  const parsed = breakDownMonth(ym);
  if (!parsed) return '-';
  return `${THAI_MONTHS[parsed.month - 1]} ${parsed.year + 543}`;
}

export function formatBuddhistDateTime(date: Date) {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear() + 543} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function formatFileTimestamp(date: Date) {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}`;
}

export function filterByTopPeriod(tickets: RepairTicket[], month: string, section: SectionKey) {
  const parsed = breakDownMonth(month);
  if (!parsed) return [];
  const upperBound = `${month}-${pad2(parsed.lastDay)}`;
  const sectionName = section === 'all' ? null : REPORT_SECTION_NAMES[section];

  return tickets.filter((ticket) => {
    const date = parseTicketDate(ticket.createdAt);
    if (!date || date.isoDate > upperBound) return false;
    if (sectionName && ticket.section !== sectionName) return false;
    return true;
  });
}

export function filterReportTickets(tickets: RepairTicket[], filters: ReportFilters) {
  const sectionName = filters.section === 'all' ? null : REPORT_SECTION_NAMES[filters.section];

  return tickets.filter((ticket) => {
    const date = parseTicketDate(ticket.createdAt);
    if (filters.period === 'monthly') {
      if (!date || date.monthKey !== filters.month) return false;
    } else if (filters.period === 'range') {
      if (!date) return false;
      if (filters.from && date.isoDate < filters.from) return false;
      if (filters.to && date.isoDate > filters.to) return false;
    }
    if (sectionName && ticket.section !== sectionName) return false;
    if (filters.status !== 'all' && ticket.status !== filters.status) return false;
    if (filters.category !== 'all' && ticket.category !== filters.category) return false;
    return true;
  });
}

export type KpiStats = {
  total: number;
  assigned: number;
  closed: number;
  pending: number;
  cancelled: number;
  closeRate: number;
  completionRate: number;
};

export function computeKpi(tickets: RepairTicket[]): KpiStats {
  const total = tickets.length;
  const cancelled = tickets.filter((t) => t.status === 'cancelled').length;
  const assigned = total - cancelled;
  const closed = tickets.filter((t) => t.status === 'closed').length;
  const pending = assigned - closed;
  return {
    total,
    assigned,
    closed,
    pending,
    cancelled,
    closeRate: assigned ? round1((closed / assigned) * 100) : 0,
    completionRate: total ? round1((closed / total) * 100) : 0,
  };
}

export type CategoryStat = {
  name: string;
  count: number;
  closed: number;
  pending: number;
  percent: number;
  color: string;
};

export function computeCategoryStats(tickets: RepairTicket[]): CategoryStat[] {
  const total = tickets.length;
  if (!total) return [];
  const map = new Map<string, { count: number; closed: number; pending: number }>();
  tickets.forEach((ticket) => {
    const cur = map.get(ticket.category) ?? { count: 0, closed: 0, pending: 0 };
    cur.count += 1;
    if (ticket.status === 'closed') cur.closed += 1;
    else if (ticket.status !== 'cancelled') cur.pending += 1;
    map.set(ticket.category, cur);
  });

  return Array.from(map.entries())
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0], 'th'))
    .map(([name, stat], idx) => ({
      name,
      count: stat.count,
      closed: stat.closed,
      pending: stat.pending,
      percent: round1((stat.count / total) * 100),
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }));
}

export type SectionStat = {
  key: 'maint' | 'asrs';
  name: string;
  shortName: string;
  total: number;
  closed: number;
  pending: number;
  cancelled: number;
  closedPercent: number;
  manpower: number;
  receivedPerManpower: number;
  closedPerManpower: number;
};

export function computeSectionStats(tickets: RepairTicket[], manpower: Manpower): SectionStat[] {
  return (['maint', 'asrs'] as const).map((key) => {
    const name = REPORT_SECTION_NAMES[key];
    const rows = tickets.filter((ticket) => ticket.section === name);
    const total = rows.length;
    const cancelled = rows.filter((t) => t.status === 'cancelled').length;
    const assigned = total - cancelled;
    const closed = rows.filter((t) => t.status === 'closed').length;
    const pending = assigned - closed;
    const count = key === 'maint' ? manpower.techCount : manpower.asrsCount;
    const safeCount = Number.isFinite(count) && count > 0 ? count : 0;
    return {
      key,
      name,
      shortName: key === 'maint' ? 'ซ่อมบำรุง' : 'Support ASRS',
      total,
      closed,
      pending,
      cancelled,
      closedPercent: total ? round1((closed / total) * 100) : 0,
      manpower: safeCount,
      receivedPerManpower: safeCount ? round1(assigned / safeCount) : 0,
      closedPerManpower: safeCount ? round1(closed / safeCount) : 0,
    };
  });
}

export type WeeklyStat = {
  label: string;
  received: number;
  closed: number;
};

export function computeWeeklyStats(tickets: RepairTicket[], month: string): WeeklyStat[] {
  const buckets = WEEKLY_BUCKETS.map((w) => ({ label: w.label, received: 0, closed: 0 }));
  if (!breakDownMonth(month)) return buckets;

  const bucketIndex = (day: number) => {
    const idx = WEEKLY_BUCKETS.findIndex((w) => day >= w.from && day <= w.to);
    return idx === -1 ? -1 : idx;
  };

  tickets.forEach((ticket) => {
    const created = parseTicketDate(ticket.createdAt);
    if (created && created.monthKey === month) {
      const idx = bucketIndex(created.day);
      if (idx >= 0) buckets[idx].received += 1;
    }
    if (ticket.closedAt) {
      const closed = parseTicketDate(ticket.closedAt);
      if (closed && closed.monthKey === month) {
        const idx = bucketIndex(closed.day);
        if (idx >= 0) buckets[idx].closed += 1;
      }
    }
  });

  return buckets;
}

export function getUnrepairableTickets(tickets: RepairTicket[]) {
  return tickets.filter(
    (ticket) => ticket.status === 'need_replace' || ticket.repairResult === 'ต้องเปลี่ยนใหม่'
  );
}

export function getPendingTickets(tickets: RepairTicket[]) {
  return tickets
    .filter((ticket) => ticket.status !== 'closed' && ticket.status !== 'cancelled')
    .slice()
    .sort((a, b) => {
      const carriedA = a.carriedOver ? 1 : 0;
      const carriedB = b.carriedOver ? 1 : 0;
      if (carriedA !== carriedB) return carriedB - carriedA;
      const dateA = parseTicketDate(a.createdAt)?.isoDate ?? '9999-12-31';
      const dateB = parseTicketDate(b.createdAt)?.isoDate ?? '9999-12-31';
      return dateA.localeCompare(dateB) || a.id.localeCompare(b.id);
    });
}
