import assert from 'node:assert/strict';
import test from 'node:test';

import { reportPath } from '../src/sections/maintenance-control/report-path.ts';
import {
  buildExcelRows,
  defaultReportFilters,
  filterText,
  formatBuddhistDateTime,
  formatFileTimestamp,
  formatThaiMonth,
  jobReportQuery,
  paginate,
  periodText,
  withCategoryColors,
} from '../src/sections/maintenance-control/report-export/report-format.ts';

const MAINT = 'ส่วนงานซ่อมบำรุงเทคนิค';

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
];

test('formatThaiMonth formats Gregorian month input', () => {
  assert.equal(formatThaiMonth('2026-12'), 'ธันวาคม 2569');
  assert.equal(formatThaiMonth('bad'), '-');
});

test('formatBuddhistDateTime and formatFileTimestamp format local dates', () => {
  const date = new Date(2026, 11, 21, 10, 59, 3);
  assert.equal(formatBuddhistDateTime(date), '21/12/2569 10:59:03');
  assert.equal(formatFileTimestamp(date), '20261221-1059');
});

test('buildExcelRows exports header, status labels and placeholders', () => {
  const rows = buildExcelRows(fixtures);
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

test('a category keeps its color whatever its rank or neighbours', () => {
  const names = [
    'งานซ่อมบำรุง',
    'งานไอที',
    'งานซ่อม ASRS',
    'งานไฟฟ้า',
    'งานสาธารณูปโภค',
    'งานซ่อมบำรุงทั่วไป',
    'งาน PM ASRS',
    'งานใหม่',
  ];
  const all = withCategoryColors(names.map((name) => ({ name })));
  assert.equal(new Set(all.map((c) => c.color)).size, names.length);
  for (const category of all) {
    assert.deepEqual(withCategoryColors([{ name: category.name }]), [category]);
  }
});

test('a new report covers this month and asks only for what the period needs', () => {
  const filters = defaultReportFilters('2027-01-05');
  assert.deepEqual(jobReportQuery(filters), {
    period: 'monthly',
    month: '2027-01',
    section: 'all',
    status: 'all',
    category: 'all',
  });
  const range = jobReportQuery({ ...filters, period: 'range', from: '2027-01-01' });
  assert.deepEqual([range.from, range.to, range.month], ['2027-01-01', '', undefined]);
});

test('the filters are written out, saying which tickets are counted', () => {
  const filters = defaultReportFilters('2026-12-05');
  assert.equal(filterText(filters), 'งานที่แจ้งในเดือน ธันวาคม 2569 · รวมทั้งแผนกเทคนิค');
  assert.equal(periodText({ ...filters, period: 'daily' }), 'งานที่แจ้งวันที่ 05/12/2569');
  assert.equal(periodText({ ...filters, period: 'yearly' }), 'งานที่แจ้งในปี 2569');
  assert.equal(
    periodText({ ...filters, period: 'range', to: '2026-12-31' }),
    'งานที่แจ้งวันที่ ... – 31/12/2569'
  );
  assert.equal(
    filterText({ ...filters, section: 'asrs', status: 'closed', category: 'งานไอที' }),
    'งานที่แจ้งในเดือน ธันวาคม 2569 · ส่วนงาน Support ASRS · สถานะปิดงาน · งานไอที'
  );
});

test('paginate keeps the order and never overfills a page', () => {
  const pages = paginate([4, 4, 4, 9, 1, 12], (n) => n, 10);
  assert.deepEqual(pages, [[4, 4], [4], [9, 1], [12]]);
  assert.deepEqual(paginate([], () => 1, 10), []);
});

test('reportPath escapes filters and keeps empty ones', () => {
  assert.equal(reportPath('tv'), '/api/reports/tv');
  const path = reportPath('jobs', { category: 'งาน & ซ่อม', month: '', techCount: 0 });
  const query = new URLSearchParams(path.split('?')[1]);
  assert.deepEqual(Object.fromEntries(query), { category: 'งาน & ซ่อม', month: '', techCount: '0' });
});
