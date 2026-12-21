import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CATEGORY_COLORS,
  computeCategoryStats,
  computeKpi,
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
