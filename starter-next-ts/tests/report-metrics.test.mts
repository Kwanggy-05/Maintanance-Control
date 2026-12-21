import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CATEGORY_COLORS,
  buildExcelRows,
  buildLineSummary,
  computeCategoryStats,
  computeDashboardData,
  computeKpi,
  computeMonthlySummaryData,
  computeSectionStats,
  computeWeeklyStats,
  filterByTopPeriod,
  filterReportTickets,
  formatBuddhistDateTime,
  formatFileTimestamp,
  formatThaiMonth,
  getPendingTickets,
  getUnrepairableTickets,
  parseTicketDate,
} from '../src/sections/maintenance-control/report-export/report-metrics.ts';

const MAINT = 'ส่วนงานซ่อมบำรุงเทคนิค';
const ASRS = 'ส่วนงาน Support ASRS';

function ticket(overrides = {}) {
  return {
    id: 'MT-0',
    queueNo: null,
    createdAt: '05/12/2569 08:00:00',
    createdShort: '5/12',
    reporterName: 'ผู้แจ้ง',
    reporterDept: 'ฝ่าย',
    technicianName: '',
    section: MAINT,
    category: 'งานซ่อมบำรุงทั่วไป',
    categoryShort: 'ซ่',
    issue: 'อาการ',
    location: '-',
    durationText: '1 ชม.',
    durationHours: 1,
    status: 'waiting',
    partsCost: 0,
    extraCost: 0,
    vatCost: 0,
    ...overrides,
  };
}

const fixtures = [
  ticket({
    id: 'MT-1',
    createdAt: '05/12/2569 08:00:00',
    closedAt: '06/12/2569 09:00:00',
    status: 'closed',
    issue: 'ประตูพัง',
    technicianName: 'ช่างเอ',
    durationHours: 24,
  }),
  ticket({
    id: 'MT-2',
    createdAt: '10/12/2569 08:00:00',
    category: 'งานไอที',
    status: 'waiting',
    issue: 'คอมไม่ติด',
    carriedOver: true,
    durationHours: 0,
  }),
  ticket({
    id: 'MT-3',
    createdAt: '15/12/2569 08:00:00',
    section: ASRS,
    category: 'งานซ่อม ASRS',
    status: 'cancelled',
    issue: 'ยกเลิก',
    durationHours: 0,
  }),
  ticket({
    id: 'MT-4',
    createdAt: '20/12/2569 08:00:00',
    section: ASRS,
    category: 'งานซ่อม ASRS',
    status: 'waiting_parts',
    issue: 'รออะไหล่',
    durationHours: 0,
  }),
  ticket({
    id: 'MT-5',
    createdAt: '20/11/2569 08:00:00',
    category: 'งานไฟฟ้า',
    status: 'waiting',
    issue: 'ไฟดับ',
    durationHours: 0,
  }),
  ticket({
    id: 'MT-6',
    createdAt: '05/01/2570 08:00:00',
    category: 'งานไฟฟ้า',
    status: 'waiting',
    issue: 'อนาคต',
    durationHours: 0,
  }),
];

test('parseTicketDate converts Buddhist-era dates to ISO month and date', () => {
  assert.deepEqual(parseTicketDate('05/12/2569 08:15:00'), {
    day: 5,
    month: 12,
    year: 2569,
    monthKey: '2026-12',
    isoDate: '2026-12-05',
  });
  assert.equal(parseTicketDate('bad'), null);
});

test('formatThaiMonth formats Gregorian month input', () => {
  assert.equal(formatThaiMonth('2026-12'), 'ธันวาคม 2569');
  assert.equal(formatThaiMonth('bad'), '-');
});

test('formatBuddhistDateTime and formatFileTimestamp format local dates', () => {
  const date = new Date(2026, 11, 21, 10, 59, 3);
  assert.equal(formatBuddhistDateTime(date), '21/12/2569 10:59:03');
  assert.equal(formatFileTimestamp(date), '20261221-1059');
});

test('filterByTopPeriod uses as-of-end-of-month population and section filter', () => {
  const decAll = filterByTopPeriod(fixtures, '2026-12', 'all');
  assert.deepEqual(
    decAll.map((t) => t.id),
    ['MT-1', 'MT-2', 'MT-3', 'MT-4', 'MT-5']
  );
  assert.deepEqual(
    filterByTopPeriod(fixtures, '2026-12', 'maint').map((t) => t.id),
    ['MT-1', 'MT-2', 'MT-5']
  );
  assert.deepEqual(
    filterByTopPeriod(fixtures, '2026-12', 'asrs').map((t) => t.id),
    ['MT-3', 'MT-4']
  );
});

test('filterReportTickets filters by period, range, section, status and category', () => {
  const base = {
    period: 'all',
    month: '2026-12',
    from: '',
    to: '',
    section: 'all',
    status: 'all',
    category: 'all',
  };
  assert.equal(filterReportTickets(fixtures, base).length, 6);
  assert.deepEqual(
    filterReportTickets(fixtures, { ...base, period: 'monthly' }).map((t) => t.id),
    ['MT-1', 'MT-2', 'MT-3', 'MT-4']
  );
  assert.deepEqual(
    filterReportTickets(fixtures, { ...base, period: 'range', from: '2026-12-01', to: '2026-12-10' }).map(
      (t) => t.id
    ),
    ['MT-1', 'MT-2']
  );
  assert.deepEqual(
    filterReportTickets(fixtures, { ...base, section: 'maint', status: 'closed', category: 'งานซ่อมบำรุงทั่วไป' }).map(
      (t) => t.id
    ),
    ['MT-1']
  );
});

test('computeKpi derives totals, pending and rates with zero guards', () => {
  assert.deepEqual(computeKpi(fixtures.slice(0, 5)), {
    total: 5,
    assigned: 4,
    closed: 1,
    pending: 3,
    cancelled: 1,
    closeRate: 25,
    completionRate: 20,
  });
  assert.deepEqual(computeKpi([]), {
    total: 0,
    assigned: 0,
    closed: 0,
    pending: 0,
    cancelled: 0,
    closeRate: 0,
    completionRate: 0,
  });
});

test('computeCategoryStats groups, sorts and colors categories', () => {
  const rows = [
    ticket({ id: 'A1', category: 'A', status: 'closed' }),
    ticket({ id: 'A2', category: 'A', status: 'waiting' }),
    ticket({ id: 'B1', category: 'B', status: 'closed' }),
  ];
  const stats = computeCategoryStats(rows);
  assert.equal(stats.length, 2);
  assert.deepEqual(stats[0], {
    name: 'A',
    count: 2,
    closed: 1,
    pending: 1,
    percent: 66.7,
    color: CATEGORY_COLORS[0],
  });
  assert.deepEqual(stats[1], {
    name: 'B',
    count: 1,
    closed: 1,
    pending: 0,
    percent: 33.3,
    color: CATEGORY_COLORS[1],
  });
  assert.deepEqual(computeCategoryStats([]), []);
});

test('computeSectionStats computes per-section rates, manpower and per-person values', () => {
  const rows = [
    ticket({ id: 'M1', section: MAINT, status: 'closed' }),
    ticket({ id: 'M2', section: MAINT, status: 'waiting' }),
    ticket({ id: 'A1', section: ASRS, status: 'cancelled' }),
  ];
  const stats = computeSectionStats(rows, { techCount: 2, asrsCount: 1 });
  assert.equal(stats.length, 2);
  assert.equal(stats[0].key, 'maint');
  assert.equal(stats[0].total, 2);
  assert.equal(stats[0].closed, 1);
  assert.equal(stats[0].pending, 1);
  assert.equal(stats[0].closedPercent, 50);
  assert.equal(stats[0].manpower, 2);
  assert.equal(stats[0].receivedPerManpower, 1);
  assert.equal(stats[0].closedPerManpower, 0.5);
  assert.equal(stats[1].key, 'asrs');
  assert.equal(stats[1].total, 1);
  assert.equal(stats[1].cancelled, 1);
  assert.equal(stats[1].pending, 0);
  assert.equal(stats[1].closedPercent, 0);
  assert.equal(stats[1].receivedPerManpower, 0);

  const zero = computeSectionStats(rows, { techCount: 0, asrsCount: 0 });
  assert.equal(zero[0].receivedPerManpower, 0);
  assert.equal(zero[0].closedPerManpower, 0);
  assert.equal(Number.isNaN(zero[0].closedPercent), false);
});

test('computeWeeklyStats buckets received and closed weeks by Buddhist month', () => {
  const rows = [
    ticket({ id: 'W1', createdAt: '05/12/2569 08:00:00', status: 'waiting' }),
    ticket({
      id: 'W2',
      createdAt: '20/11/2569 08:00:00',
      closedAt: '20/12/2569 09:00:00',
      status: 'closed',
    }),
    ticket({ id: 'W3', createdAt: '05/01/2569 08:00:00', status: 'waiting' }),
  ];
  const weekly = computeWeeklyStats(rows, '2026-12');
  assert.deepEqual(
    weekly.map((w) => w.label),
    ['สัปดาห์ 1', 'สัปดาห์ 2', 'สัปดาห์ 3', 'สัปดาห์ 4', 'สัปดาห์ 5']
  );
  assert.equal(weekly[0].received, 1);
  assert.equal(weekly[2].closed, 1);
  assert.equal(weekly[0].closed, 0);
  assert.equal(weekly[1].received, 0);
});

test('getUnrepairableTickets selects need_replace or marked repair result', () => {
  const rows = [
    ticket({ id: 'U1', status: 'need_replace' }),
    ticket({ id: 'U2', status: 'done', repairResult: 'ต้องเปลี่ยนใหม่' }),
    ticket({ id: 'U3', status: 'waiting' }),
  ];
  assert.deepEqual(
    getUnrepairableTickets(rows).map((t) => t.id),
    ['U1', 'U2']
  );
});

test('getPendingTickets sorts carried-over first then oldest', () => {
  assert.deepEqual(
    getPendingTickets(fixtures.slice(0, 5)).map((t) => t.id),
    ['MT-2', 'MT-5', 'MT-4']
  );
});

const decFixtures = fixtures.slice(0, 5);

test('buildLineSummary writes real-data LINE text for all and single section', () => {
  const text = buildLineSummary({
    tickets: fixtures,
    month: '2026-12',
    section: 'all',
    manpower: { techCount: 2, asrsCount: 1 },
  });
  assert.match(text, /^📋 สรุปผลการปฏิบัติงาน แผนกเทคนิค/);
  assert.equal(text.includes('ข้อมูลจำลอง'), false);
  assert.match(text, /ธันวาคม 2569/);
  assert.match(text, /งานที่ได้รับมอบหมาย 4 งาน/);
  assert.match(text, /ดำเนินการแล้วเสร็จ 1 งาน/);
  assert.match(text, /งานคงค้าง 3 งาน/);
  assert.match(text, /อัตราปิดงาน 25\.0%/);
  assert.match(text, /ยกเลิกงาน 1 งาน/);
  assert.match(text, /ส่วนงานซ่อมบำรุงเทคนิค: 3 งาน \| ปิด 1 \| คงค้าง 2 \| 1\.5 งาน\/คน/);
  assert.match(text, /ส่วนงาน Support ASRS: 1 งาน \| ปิด 0 \| คงค้าง 1 \| 1\.0 งาน\/คน/);
  assert.match(text, /1\. MT-2 · คอมไม่ติด \| รอช่างรับ/);
  assert.match(text, /2\. MT-5 · ไฟดับ \| รอช่างรับ/);
  assert.match(text, /3\. MT-4 · รออะไหล่ \| รออะไหล่/);
  assert.match(text, /งานซ่อม ASRS — 2 งาน \(50\.0%\)/);

  const maintText = buildLineSummary({
    tickets: fixtures,
    month: '2026-12',
    section: 'maint',
    manpower: { techCount: 2, asrsCount: 1 },
  });
  assert.equal(maintText.includes('ส่วนงาน Support ASRS'), false);
  assert.match(maintText, /อัตราปิดงาน 33\.3%/);
  assert.match(maintText, /งานที่ได้รับมอบหมาย 3 งาน/);
});

test('buildExcelRows exports header, status labels and placeholders', () => {
  const rows = buildExcelRows(fixtures.slice(0, 2));
  assert.deepEqual(rows[0], [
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
  ]);
  assert.deepEqual(rows[1], [
    1,
    'MT-1',
    '05/12/2569',
    'ประตูพัง',
    '-',
    'งานซ่อมบำรุงทั่วไป',
    MAINT,
    'ปิดงาน',
    'ผู้แจ้ง',
    'ฝ่าย',
    'ช่างเอ',
    '-',
    '06/12/2569',
    24,
  ]);
  assert.deepEqual(rows[2], [
    2,
    'MT-2',
    '10/12/2569',
    'คอมไม่ติด',
    '-',
    'งานไอที',
    MAINT,
    'รอช่างรับ',
    'ผู้แจ้ง',
    'ฝ่าย',
    '-',
    '-',
    '-',
    0,
  ]);
  assert.equal(buildExcelRows([]).length, 1);
});

test('computeMonthlySummaryData produces KPI, closed donut, insights and summary', () => {
  const data = computeMonthlySummaryData({ tickets: fixtures, month: '2026-12', section: 'all' });
  assert.equal(data.monthLabel, 'ธันวาคม 2569');
  assert.equal(data.sectionLabel, 'แผนกเทคนิค');
  assert.deepEqual(data.kpi, {
    total: 5,
    assigned: 4,
    closed: 1,
    pending: 3,
    cancelled: 1,
    closeRate: 25,
    completionRate: 20,
  });
  assert.equal(data.closedCategories.length, 1);
  assert.equal(data.closedCategories[0].name, 'งานซ่อมบำรุงทั่วไป');
  assert.equal(data.closedCategories[0].percent, 100);
  assert.equal(data.pending.length, 3);
  assert.equal(data.pendingTotal, 3);
  assert.equal(data.pending[0].id, 'MT-2');
  assert.deepEqual(data.unrepairable, []);
  assert.deepEqual(data.insights, [
    'งานซ่อมบำรุงทั่วไป มีจำนวนสูงสุด 1 งาน คิดเป็น 100% ของงานที่ปิดแล้ว',
    'มีกลุ่มงานเดียวที่ปิดงานได้ในเดือนนี้',
    'ภาพรวมสามารถปิดงานได้ 20% และมีงานคงค้าง 3 งาน',
    'ควรเร่งติดตามงานคงค้าง 3 งาน โดยให้ความสำคัญกับงานเกิน SLA และงานรออะไหล่ก่อน',
  ]);
  assert.match(data.summary, /ธันวาคม 2569/);
  assert.match(data.summary, /แผนกเทคนิค/);
  assert.match(data.summary, /5 งาน/);
  assert.match(data.summary, /20%/);
  assert.match(data.summary, /คงค้าง 3 งาน/);
  assert.match(data.summary, /งานซ่อมบำรุงทั่วไป 1 งาน/);

  const maint = computeMonthlySummaryData({ tickets: fixtures, month: '2026-12', section: 'maint' });
  assert.equal(maint.sectionLabel, 'ส่วนงานซ่อมบำรุงเทคนิค');
  assert.equal(maint.kpi.total, 3);
  assert.equal(maint.kpi.pending, 2);

  const empty = computeMonthlySummaryData({ tickets: [], month: '2026-12', section: 'all' });
  const emptyText = `${empty.insights.join(' ')} ${empty.summary}`;
  assert.equal(emptyText.includes('NaN'), false);
  assert.equal(empty.pending.length, 0);
  assert.match(empty.insights[0], /ยังไม่มีงานที่ปิด/);
});

test('computeDashboardData produces KPI, weekly, performance cards and summary', () => {
  const data = computeDashboardData({
    tickets: fixtures,
    month: '2026-12',
    section: 'all',
    manpower: { techCount: 2, asrsCount: 1 },
  });
  assert.equal(data.monthLabel, 'ธันวาคม 2569');
  assert.equal(data.sectionLabel, 'แผนกเทคนิค');
  assert.equal(data.kpi.assigned, 4);
  assert.equal(data.kpi.closed, 1);
  assert.equal(data.kpi.pending, 3);
  assert.equal(data.kpi.closeRate, 25);
  assert.equal(data.manpower, 3);
  assert.equal(data.receivedPerPerson, 1.3);
  assert.equal(data.closedPerPerson, 0.3);
  assert.equal(data.weekly.length, 5);
  assert.equal(data.sections.length, 2);
  assert.equal(data.sections[0].key, 'maint');
  assert.equal(data.sections[0].receivedPerManpower, 1.5);
  assert.equal(data.sections[0].closedPerManpower, 0.5);
  assert.equal(data.closedCategories.length, 1);
  assert.match(data.summary, /ธันวาคม 2569/);
  assert.match(data.summary, /ทีมช่าง 3 คน/);
  assert.match(data.summary, /รับงาน 4 งาน/);
  assert.match(data.summary, /ปิดงาน 1 งาน/);
  assert.match(data.summary, /อัตราปิดงาน 25%/);
  assert.match(data.summary, /คงค้าง 3 งาน/);
  assert.equal(data.summary.includes('NaN'), false);

  const maint = computeDashboardData({
    tickets: fixtures,
    month: '2026-12',
    section: 'maint',
    manpower: { techCount: 2, asrsCount: 1 },
  });
  assert.equal(maint.sectionLabel, 'ส่วนงานซ่อมบำรุงเทคนิค');
  assert.equal(maint.sections.length, 1);
  assert.equal(maint.sections[0].key, 'maint');
  assert.equal(maint.manpower, 2);
  assert.equal(maint.kpi.total, 3);
  assert.equal(maint.kpi.assigned, 3);
  assert.equal(maint.kpi.closed, 1);
  assert.equal(maint.kpi.pending, 2);
  assert.match(maint.summary, /ทีมช่าง 2 คน/);

  const empty = computeDashboardData({
    tickets: [],
    month: '2026-12',
    section: 'all',
    manpower: { techCount: 0, asrsCount: 0 },
  });
  assert.equal(empty.summary.includes('NaN'), false);
  assert.equal(empty.manpower, 0);
  assert.equal(empty.closedPerPerson, 0);
  assert.equal(empty.receivedPerPerson, 0);
});
