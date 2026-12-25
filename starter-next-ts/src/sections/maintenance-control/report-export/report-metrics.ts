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
  pending_cancel: 'รออนุมัติยกเลิก',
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
    const countValue = Number.isFinite(count) && count > 0 ? count : 0;
    return {
      key,
      name,
      shortName: key === 'maint' ? 'ซ่อมบำรุง' : 'Support ASRS',
      total,
      closed,
      pending,
      cancelled,
      closedPercent: total ? round1((closed / total) * 100) : 0,
      manpower: countValue,
      receivedPerManpower: countValue ? round1(assigned / countValue) : 0,
      closedPerManpower: countValue ? round1(closed / countValue) : 0,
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

// ----------------------------------------------------------------------

function pctText(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function sectionLabelFor(section: SectionKey) {
  return section === 'all' ? 'แผนกเทคนิค' : REPORT_SECTION_NAMES[section];
}

function safeCount(value: number) {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function buildLineSummary({
  tickets,
  month,
  section,
  manpower,
}: {
  tickets: RepairTicket[];
  month: string;
  section: SectionKey;
  manpower: Manpower;
}) {
  const filtered = filterByTopPeriod(tickets, month, section);
  const kpi = computeKpi(filtered);
  const categories = computeCategoryStats(filtered);
  const sectionStats = computeSectionStats(filtered, manpower);
  const includedSections = section === 'all' ? sectionStats : sectionStats.filter((s) => s.key === section);
  const sectionLabel = sectionLabelFor(section);
  const techCount = safeCount(manpower.techCount);
  const asrsCount = safeCount(manpower.asrsCount);
  const manpowerTotal = section === 'all' ? techCount + asrsCount : section === 'maint' ? techCount : asrsCount;
  const manpowerDetail =
    section === 'all' ? ` — เทคนิคซ่อมบำรุง ${techCount} คน | Support ASRS ${asrsCount} คน` : '';

  const lines: string[] = [];
  lines.push(`📋 สรุปผลการปฏิบัติงาน ${sectionLabel}`);
  lines.push(
    `ศูนย์กระจายสินค้า | ประจำเดือน ${formatThaiMonth(month)} · ${
      section === 'all' ? 'รวมทั้งแผนกเทคนิค' : REPORT_SECTION_NAMES[section]
    }`
  );
  lines.push('');
  lines.push('📊 ภาพรวมผลการดำเนินงาน');
  lines.push(`• งานที่ได้รับมอบหมาย ${kpi.assigned} งาน`);
  lines.push(`• ดำเนินการแล้วเสร็จ ${kpi.closed} งาน`);
  lines.push(`• งานคงค้าง ${kpi.pending} งาน`);
  lines.push(`• อัตราปิดงาน ${kpi.closeRate.toFixed(1)}%`);
  lines.push(`• อัตรากำลังพลรวม ${manpowerTotal} คน${manpowerDetail}`);
  includedSections.forEach((s) => {
    const sectionAssigned = s.total - s.cancelled;
    lines.push(
      `• ${s.name}: ${sectionAssigned} งาน | ปิด ${s.closed} | คงค้าง ${s.pending} | ${s.receivedPerManpower.toFixed(1)} งาน/คน`
    );
  });
  lines.push(`• ยกเลิกงาน ${kpi.cancelled} งาน (ไม่นำมาคำนวณอัตราปิดงาน)`);
  lines.push('');
  lines.push('🔧 สรุปตามกลุ่มงาน');
  if (!categories.length) {
    lines.push('ยังไม่มีงานในเดือนนี้');
  } else {
    categories.forEach((c, idx) => {
      const pct = kpi.assigned ? round1((c.count / kpi.assigned) * 100) : 0;
      lines.push(
        `${idx + 1}. ${c.name} — ${c.count} งาน (${pct.toFixed(1)}%) | ปิด ${c.closed} | คงค้าง ${c.pending}`
      );
    });
  }
  lines.push('');
  lines.push('⏱ งานคงค้างที่ต้องติดตาม');
  const pending = getPendingTickets(filtered).slice(0, 5);
  if (!pending.length) {
    lines.push('ไม่มีงานคงค้าง');
  } else {
    pending.forEach((t, idx) => {
      lines.push(`${idx + 1}. ${t.id} · ${t.issue} | ${STATUS_LABELS[t.status]}`);
    });
  }
  return lines.join('\n');
}

const EXCEL_HEADER = [
  '#',
  'เลขที่ใบแจ้งซ่อม',
  'วันที่แจ้ง',
  'อาการ/ปัญหา',
  'สถานที่/อุปกรณ์',
  'ประเภทงาน',
  'ส่วนงาน',
  'สถานะ',
  'ผู้แจ้ง',
  'แผนกผู้แจ้ง',
  'ช่างผู้รับงาน',
  'วันที่รับงาน',
  'วันที่ปิดงาน',
  'ระยะเวลา (ชม.)',
];

export function buildExcelRows(tickets: RepairTicket[]): (string | number)[][] {
  return [
    EXCEL_HEADER,
    ...tickets.map((t, idx) => [
      idx + 1,
      t.id,
      t.createdAt.split(' ')[0] ?? '',
      t.issue,
      t.location,
      t.category,
      t.section,
      STATUS_LABELS[t.status],
      t.reporterName,
      t.reporterDept,
      t.technicianName || '-',
      t.acceptedAt?.split(' ')[0] || '-',
      t.closedAt?.split(' ')[0] || '-',
      t.durationHours,
    ]),
  ];
}

export type MonthlySummaryData = {
  monthLabel: string;
  sectionLabel: string;
  kpi: KpiStats;
  closedCategories: CategoryStat[];
  insights: string[];
  unrepairable: RepairTicket[];
  pending: RepairTicket[];
  pendingTotal: number;
  summary: string;
};

function buildMonthlyInsights(kpi: KpiStats, closedCategories: CategoryStat[]) {
  const top = closedCategories[0];
  const second = closedCategories[1];
  const first = top
    ? `${top.name} มีจำนวนสูงสุด ${top.count} งาน คิดเป็น ${pctText(top.percent)}% ของงานที่ปิดแล้ว`
    : 'ยังไม่มีงานที่ปิดในเดือนนี้';
  const secondLine = top
    ? second
      ? `${second.name} จำนวน ${second.count} งาน เป็นกลุ่มงานลำดับรองที่ควรติดตามแนวโน้มซ้ำ`
      : 'มีกลุ่มงานเดียวที่ปิดงานได้ในเดือนนี้'
    : 'ยังไม่มีกลุ่มงานที่ปิดงานได้ในเดือนนี้';
  const third = `ภาพรวมสามารถปิดงานได้ ${pctText(kpi.completionRate)}% และมีงานคงค้าง ${kpi.pending} งาน`;
  const fourth = kpi.pending
    ? `ควรเร่งติดตามงานคงค้าง ${kpi.pending} งาน โดยให้ความสำคัญกับงานเกิน SLA และงานรออะไหล่ก่อน`
    : 'ไม่มีงานคงค้างที่ต้องติดตามในเดือนนี้';
  return [first, secondLine, third, fourth];
}

export function computeMonthlySummaryData({
  tickets,
  month,
  section,
}: {
  tickets: RepairTicket[];
  month: string;
  section: SectionKey;
}): MonthlySummaryData {
  const filtered = filterByTopPeriod(tickets, month, section);
  const kpi = computeKpi(filtered);
  const closedCategories = computeCategoryStats(filtered.filter((t) => t.status === 'closed'));
  const pendingAll = getPendingTickets(filtered);
  const monthLabel = formatThaiMonth(month);
  const sectionLabel = sectionLabelFor(section);
  const insights = buildMonthlyInsights(kpi, closedCategories);
  const top = closedCategories[0];
  const summary = kpi.total
    ? `${monthLabel} ${sectionLabel} ศูนย์กระจายสินค้าวังน้อย รับผิดชอบงานแจ้งซ่อม ${kpi.total} งาน ดำเนินการแล้วเสร็จ ${kpi.closed} งาน คิดเป็น ${pctText(kpi.completionRate)}% และคงค้าง ${kpi.pending} งาน โดยกลุ่มงานหลักคือ ${top ? `${top.name} ${top.count} งาน` : 'ยังไม่มีงานที่ปิด'}`
    : `ยังไม่มีข้อมูลงานในเดือนนี้ (${monthLabel})`;

  return {
    monthLabel,
    sectionLabel,
    kpi,
    closedCategories,
    insights,
    unrepairable: getUnrepairableTickets(filtered),
    pending: pendingAll.slice(0, 6),
    pendingTotal: pendingAll.length,
    summary,
  };
}

export type DashboardData = {
  monthLabel: string;
  sectionLabel: string;
  kpi: KpiStats;
  manpower: number;
  receivedPerPerson: number;
  closedPerPerson: number;
  weekly: WeeklyStat[];
  closedCategories: CategoryStat[];
  sections: SectionStat[];
  summary: string;
};

export function computeDashboardData({
  tickets,
  month,
  section,
  manpower,
}: {
  tickets: RepairTicket[];
  month: string;
  section: SectionKey;
  manpower: Manpower;
}): DashboardData {
  const filtered = filterByTopPeriod(tickets, month, section);
  const kpi = computeKpi(filtered);
  const monthLabel = formatThaiMonth(month);
  const sectionLabel = sectionLabelFor(section);
  const allSections = computeSectionStats(filtered, manpower);
  const sections = section === 'all' ? allSections : allSections.filter((s) => s.key === section);
  const techCount = safeCount(manpower.techCount);
  const asrsCount = safeCount(manpower.asrsCount);
  const totalManpower = section === 'all' ? techCount + asrsCount : section === 'maint' ? techCount : asrsCount;
  const receivedPerPerson = totalManpower ? round1(kpi.assigned / totalManpower) : 0;
  const closedPerPerson = totalManpower ? round1(kpi.closed / totalManpower) : 0;
  const weekly = computeWeeklyStats(filtered, month);
  const closedCategories = computeCategoryStats(filtered.filter((t) => t.status === 'closed'));
  const top = closedCategories[0];
  const summary = `${monthLabel} ทีมช่าง ${totalManpower} คน รับงาน ${kpi.assigned} งาน หรือ ${receivedPerPerson.toFixed(1)} งานต่อคน ปิดงาน ${kpi.closed} งาน หรือ ${closedPerPerson.toFixed(1)} งานต่อคน อัตราปิดงาน ${pctText(kpi.closeRate)}% คงค้าง ${kpi.pending} งาน โดยกลุ่มงานหลักคือ ${top ? `${top.name} ${top.count} งาน` : '-'} — ควรเร่งลดงานคงค้าง และกระจายงานให้ทั่วถึง`;

  return {
    monthLabel,
    sectionLabel,
    kpi,
    manpower: totalManpower,
    receivedPerPerson,
    closedPerPerson,
    weekly,
    closedCategories,
    sections,
    summary,
  };
}
