import type { ReportSection } from '../types';
import type { RepairTicket } from '../mock-data';

// How reports look: labels, colors, dates and the Excel layout.
// The numbers in them are worked out by the backend (src/modules/reports).

// ----------------------------------------------------------------------

// Eight colors that stay apart for color-blind readers too. Each category keeps its own, so
// filtering or a change in the ranking never repaints it.
const CATEGORY_COLORS: Record<string, string> = {
  งานซ่อมบำรุง: '#257de0',
  งานไอที: '#f47230',
  'งานซ่อม ASRS': '#00b894',
  งานไฟฟ้า: '#f2a600',
  งานสาธารณูปโภค: '#ee7fac',
  งานซ่อมบำรุงทั่วไป: '#008a17',
  'งาน PM ASRS': '#6a4ce2',
};
const NEW_CATEGORY_COLOR = '#ec4647';
const OTHER_CATEGORY_COLOR = '#7f9288';

/** Gives each category its chart color. One added later gets the last color, further ones gray. */
export function withCategoryColors<T extends { name: string }>(
  categories: T[]
): (T & { color: string })[] {
  const added = categories
    .map(({ name }) => name)
    .filter((name) => !(name in CATEGORY_COLORS))
    .sort();
  return categories.map((category) => ({
    ...category,
    color:
      CATEGORY_COLORS[category.name] ??
      (category.name === added[0] ? NEW_CATEGORY_COLOR : OTHER_CATEGORY_COLOR),
  }));
}

export const REPORT_SECTION_OPTIONS: { value: ReportSection; label: string }[] = [
  { value: 'all', label: 'รวมทั้งแผนกเทคนิค' },
  { value: 'maint', label: 'ส่วนงานซ่อมบำรุงเทคนิค' },
  { value: 'asrs', label: 'ส่วนงาน Support ASRS' },
];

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

function pad2(value: number) {
  return String(value).padStart(2, '0');
}

export function formatThaiMonth(ym: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(ym);
  return match ? `${THAI_MONTHS[Number(match[2]) - 1]} ${Number(match[1]) + 543}` : '-';
}

export function formatBuddhistDateTime(date: Date) {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear() + 543} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function formatFileTimestamp(date: Date) {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}`;
}

// ---------------------------------------------------------------- filters

export type ReportPeriod = 'all' | 'daily' | 'monthly' | 'yearly' | 'range';

/** The one set of filters of the Real-time report. The screen and every file follow it. */
export type ReportFilters = {
  period: ReportPeriod;
  /** YYYY-MM-DD */
  date: string;
  /** YYYY-MM */
  month: string;
  /** YYYY, not in the Buddhist era. */
  year: string;
  from: string;
  to: string;
  section: ReportSection;
  status: 'all' | RepairTicket['status'];
  category: string;
};

export const REPORT_PERIOD_OPTIONS: { value: ReportPeriod; label: string }[] = [
  { value: 'monthly', label: 'รายเดือน' },
  { value: 'daily', label: 'รายวัน' },
  { value: 'yearly', label: 'รายปี' },
  { value: 'range', label: 'ช่วงวันที่' },
  { value: 'all', label: 'ทุกช่วงเวลา' },
];

/** This month, everything included. `today` is YYYY-MM-DD in Thai time. */
export function defaultReportFilters(today: string): ReportFilters {
  return {
    period: 'monthly',
    date: today,
    month: today.slice(0, 7),
    year: today.slice(0, 4),
    from: '',
    to: '',
    section: 'all',
    status: 'all',
    category: 'all',
  };
}

/** The filters as the backend reads them, without the fields of the other periods. */
export function jobReportQuery(filters: ReportFilters): Record<string, string> {
  const { period, date, month, year, from, to, section, status, category } = filters;
  const dates = {
    all: {},
    daily: { date },
    monthly: { month },
    yearly: { year },
    range: { from, to },
  };
  return { period, ...dates[period], section, status, category };
}

const thaiDate = (isoDate: string) => {
  const [year, month, day] = isoDate.split('-');
  return isoDate ? `${day}/${month}/${Number(year) + 543}` : '...';
};

/**
 * Says exactly which tickets are counted: only those reported in the period, not the work still
 * open from before it (datesOf in the backend's reports/calculations.ts).
 */
export function periodText(filters: ReportFilters): string {
  switch (filters.period) {
    case 'daily':
      return filters.date ? `งานที่แจ้งวันที่ ${thaiDate(filters.date)}` : 'ยังไม่ได้เลือกวันที่';
    case 'monthly':
      return filters.month
        ? `งานที่แจ้งในเดือน ${formatThaiMonth(filters.month)}`
        : 'ยังไม่ได้เลือกเดือน';
    case 'yearly':
      return `งานที่แจ้งในปี ${Number(filters.year) + 543}`;
    case 'range':
      return filters.from || filters.to
        ? `งานที่แจ้งวันที่ ${thaiDate(filters.from)} – ${thaiDate(filters.to)}`
        : 'ทุกช่วงเวลา';
    default:
      return 'ทุกช่วงเวลา';
  }
}

export const sectionText = (section: ReportSection) =>
  REPORT_SECTION_OPTIONS.find((option) => option.value === section)?.label ?? '';

/** Every filter in use, for the heading of a document. */
export function filterText(filters: ReportFilters): string {
  return [
    periodText(filters),
    sectionText(filters.section),
    filters.status !== 'all' && `สถานะ${STATUS_LABELS[filters.status]}`,
    filters.category !== 'all' && filters.category,
  ]
    .filter(Boolean)
    .join(' · ');
}

// ---------------------------------------------------------------- documents

/** Fills pages from the top; an item that no longer fits starts the next page. */
export function paginate<T>(items: T[], heightOf: (item: T) => number, pageHeight: number): T[][] {
  const pages: T[][] = [];
  let used = 0;
  for (const item of items) {
    const height = heightOf(item);
    if (!pages.length || used + height > pageHeight) {
      pages.push([]);
      used = 0;
    }
    pages[pages.length - 1].push(item);
    used += height;
  }
  return pages;
}

// ----------------------------------------------------------------------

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

/** 50 -> '50', 33.333 -> '33.3' */
export function pctText(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
