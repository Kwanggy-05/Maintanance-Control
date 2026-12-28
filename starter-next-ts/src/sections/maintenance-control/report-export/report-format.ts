import type { ReportSection } from '../types';
import type { RepairTicket } from '../mock-data';

// How reports look: labels, colors, dates and the Excel layout.
// The numbers in them are worked out by the backend (src/modules/reports).

// ----------------------------------------------------------------------

export const CATEGORY_COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#eab308', '#8b5cf6', '#ef4444'];

/** Gives each category its chart color, by position. */
export function withCategoryColors<T extends object>(categories: T[]): (T & { color: string })[] {
  return categories.map((category, idx) => ({
    ...category,
    color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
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
