'use client';

import type { RepairTicket, MaterialRequestItem } from './mock-data';

import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import Collapse from '@mui/material/Collapse';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { McPageShell } from './components/mc-shell';
import {
  mcCardSx,
  MC_COLORS,
  mcDarkBtnSx,
  mcOutlinedBtnSx,
  TICKET_STATUS_META,
} from './theme';

// ----------------------------------------------------------------------

const formatBaht = (val: number) =>
  `฿${val.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

type TicketDateParts = { day: number; month: number; year: number };

function parseTicketDate(createdAt: string): TicketDateParts | null {
  const [datePart] = createdAt.split(' ');
  const [day, month, year] = datePart.split('/').map(Number);
  if (!day || !month || !year) return null;
  return { day, month, year };
}

function ticketDateKey(date: TicketDateParts) {
  return date.year * 10000 + date.month * 100 + date.day;
}

function formatTicketDate(date: TicketDateParts) {
  return `${String(date.day).padStart(2, '0')}/${String(date.month).padStart(2, '0')}/${date.year}`;
}

export function HistoryView({
  initialTickets,
  initialMaterialRequests,
}: {
  initialTickets: RepairTicket[];
  initialMaterialRequests: MaterialRequestItem[];
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [rangeMode, setRangeMode] = useState('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const tickets = initialTickets;
  const categories = useMemo(
    () => Array.from(new Set(tickets.map((t) => t.category))).filter((c) => c && (c as string) !== '-'),
    [tickets]
  );

  const latestTicketDate = useMemo(() => {
    let latest: { date: TicketDateParts; key: number } | null = null;
    for (const t of tickets) {
      const parsed = parseTicketDate(t.createdAt);
      if (!parsed) continue;
      const key = ticketDateKey(parsed);
      if (!latest || key > latest.key) latest = { date: parsed, key };
    }
    return latest?.date ?? null;
  }, [tickets]);

  const rangeLabel = useMemo(() => {
    if (rangeMode === 'all') return 'ทุกช่วงเวลา';
    if (!latestTicketDate) return 'ไม่มีข้อมูลวันที่';
    if (rangeMode === 'day') return `วันที่ ${formatTicketDate(latestTicketDate)}`;
    if (rangeMode === 'month') {
      return `เดือน ${THAI_MONTHS[latestTicketDate.month - 1] ?? latestTicketDate.month} ${latestTicketDate.year}`;
    }
    return `ปี ${latestTicketDate.year}`;
  }, [rangeMode, latestTicketDate]);

  const filtered = useMemo(
    () =>
      tickets.filter((t) => {
        const matchCat = category === 'all' || t.category === category;
        const q = search.trim().toLowerCase();
        const matchQ =
          !q ||
          t.id.toLowerCase().includes(q) ||
          t.issue.toLowerCase().includes(q) ||
          t.reporterName.toLowerCase().includes(q) ||
          TICKET_STATUS_META[t.status].label.toLowerCase().includes(q);
        if (!matchCat || !matchQ) return false;

        if (rangeMode === 'all') return true;
        if (!latestTicketDate) return false;
        const date = parseTicketDate(t.createdAt);
        if (!date) return false;
        if (rangeMode === 'year') return date.year === latestTicketDate.year;
        if (rangeMode === 'month') {
          return date.year === latestTicketDate.year && date.month === latestTicketDate.month;
        }
        return (
          date.year === latestTicketDate.year &&
          date.month === latestTicketDate.month &&
          date.day === latestTicketDate.day
        );
      }),
    [tickets, search, category, rangeMode, latestTicketDate]
  );

  const totalParts = filtered.reduce((acc, t) => acc + t.partsCost, 0);
  const totalVat = filtered.reduce((acc, t) => acc + t.vatCost, 0);
  const totalExtra = filtered.reduce((acc, t) => acc + t.extraCost, 0);
  const grandTotal = totalParts + totalVat + totalExtra;
  const closedCount = filtered.filter((t) => t.status === 'closed').length;
  const closedPct = filtered.length ? Math.round((closedCount / filtered.length) * 100) : 0;
  const replacedPartsQty = initialMaterialRequests
    .filter((m) => filtered.some((t) => t.id === m.jobId))
    .reduce((acc, m) => acc + m.qty, 0);

  const frequentIssues = useMemo(() => {
    const counts = new Map<string, number>();
    filtered.forEach((t) => counts.set(t.category, (counts.get(t.category) ?? 0) + 1));
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count], idx) => ({ rank: idx + 1, title: name, category: 'ประเภทงาน', count }));
  }, [filtered]);

  const monthlyCostSummary = useMemo(() => {
    const groups = new Map<string, { month: string; jobs: number; total: number }>();
    filtered.forEach((t) => {
      const datePart = t.createdAt.split(' ')[0];
      const [, m, y] = datePart.split('/');
      const key = `${y}-${m}`;
      const current = groups.get(key) ?? {
        month: `${THAI_MONTHS[Number(m) - 1] ?? m} ${y}`,
        jobs: 0,
        total: 0,
      };
      current.jobs += 1;
      current.total += t.partsCost + t.vatCost + t.extraCost;
      groups.set(key, current);
    });
    return Array.from(groups.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 12)
      .map(([, value]) => value);
  }, [filtered]);

  const annualJobs = filtered.length;
  const annualTotal = filtered.reduce((acc, t) => acc + t.partsCost + t.vatCost + t.extraCost, 0);
  const annualYear = filtered[0]?.createdAt.split(' ')[0].split('/')[2] ?? '-';

  const handleExportCsv = () => {
    const headers = [
      'เลขใบงาน',
      'วันที่แจ้ง',
      'อาการ/ปัญหา',
      'ผู้แจ้ง',
      'แผนกผู้แจ้ง',
      'ประเภทงาน',
      'สถานะ',
      'ช่างผู้รับผิดชอบหลัก',
      'ผู้ปฏิบัติงานร่วม',
      'ความเร่งด่วน',
      'วันที่ปิดงาน',
      'ค่าอะไหล่ก่อน VAT',
      'VAT อะไหล่',
      'ค่าอะไหล่รวมซ่อม',
      'ค่าแรง',
      'ค่า Service ภายนอก',
      'ค่าเดินทาง',
      'ค่าผู้รับเหมา',
      'ค่าใช้จ่ายอื่น',
      'ค่าใช้จ่ายเพิ่มเติมรวม',
      'ค่าใช้จ่ายรวมทั้งสิ้น',
      'อะไหล่ที่เปลี่ยน',
    ];

    const rows = filtered.map((row) => {
      const otherExtra = Math.max(
        row.extraCost -
          (row.laborCost ?? 0) -
          (row.externalServiceCost ?? 0) -
          (row.travelCost ?? 0) -
          (row.vendorCost ?? 0),
        0
      );
      const replacedParts = initialMaterialRequests
        .filter((m) => m.jobId === row.id)
        .map((p) => `${p.partName} (${p.partCode}) x ${p.qty} ${p.unit}`)
        .join('; ');

      return [
        row.id,
        row.createdAt,
        row.issue,
        row.reporterName,
        row.reporterDept,
        row.category,
        TICKET_STATUS_META[row.status].label,
        row.technicianName,
        row.workingWith || '',
        row.urgency ?? (row.critical ? 'วิกฤต' : 'ปกติ'),
        row.closedAt || '',
        row.partsCost,
        row.vatCost,
        row.partsCost + row.vatCost,
        row.laborCost ?? 0,
        row.externalServiceCost ?? 0,
        row.travelCost ?? 0,
        row.vendorCost ?? 0,
        otherExtra,
        row.extraCost,
        row.partsCost + row.vatCost + row.extraCost,
        replacedParts,
      ];
    });

    const csv = [headers, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `maintenance-history-${rangeMode}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <McPageShell
      title="ประวัติการซ่อมและค่าใช้จ่าย"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* Search & filter card matching 15.png */}
      <Box sx={{ ...mcCardSx, p: 2.5, mb: 2.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1.5 }}>
          ค้นหาและกรองประวัติ
        </Typography>
        <Grid container spacing={2} alignItems="flex-end">
          <Grid size={{ xs: 12, md: 9 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
              ค้นหาใบงาน
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="เลขใบงาน อาการ อุปกรณ์ ผู้แจ้ง ช่าง หรือสถานะ"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#fbfcfb' } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
              ประเภทงาน
            </Typography>
            <Select
              fullWidth
              size="small"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              sx={{ borderRadius: '10px' }}
            >
              <MenuItem value="all">ทั้งหมด</MenuItem>
              {categories.map((c) => (
                <MenuItem key={c} value={c}>{c}</MenuItem>
              ))}
            </Select>
          </Grid>
        </Grid>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={1.5}
          sx={{ mt: 2 }}
        >
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            {[
              { key: 'all', label: 'ทั้งหมด' },
              { key: 'day', label: 'รายวัน' },
              { key: 'month', label: 'รายเดือน' },
              { key: 'year', label: 'รายปี' },
            ].map((m) => (
              <Button
                key={m.key}
                size="small"
                onClick={() => setRangeMode(m.key)}
                sx={rangeMode === m.key ? mcDarkBtnSx : mcOutlinedBtnSx}
              >
                {m.label}
              </Button>
            ))}
            <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, fontWeight: 600, ml: { sm: 0.5 } }}>
              ช่วงข้อมูล: {rangeLabel}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" onClick={handleExportCsv} sx={mcOutlinedBtnSx}>
              ส่งออก CSV
            </Button>
            <Button size="small" variant="outlined" onClick={() => window.print()} sx={mcOutlinedBtnSx}>
              พิมพ์รายงาน
            </Button>
          </Stack>
        </Stack>
      </Box>

      {/* 5 KPI cards matching 15.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          { label: 'ใบงานที่พบ', value: String(filtered.length), sub: 'ทุกสถานะ', highlight: false },
          { label: 'ปิดงานแล้ว', value: String(closedCount), sub: `${closedPct}%`, highlight: false },
          { label: 'อะไหล่ที่เปลี่ยน', value: String(replacedPartsQty), sub: 'หน่วย', highlight: false },
          { label: 'ค่าอะไหล่ก่อน VAT', value: formatBaht(totalParts), sub: `VAT ${formatBaht(totalVat)}`, highlight: false },
          { label: 'ค่าใช้จ่ายรวมทุกใบงาน', value: formatBaht(grandTotal), sub: `อะไหล่ ${formatBaht(totalParts)} + เพิ่มเติม ${formatBaht(totalExtra)}`, highlight: true },
        ].map((k) => (
          <Grid key={k.label} size={{ xs: 6, md: 2.4 }}>
            <Box
              sx={{
                ...mcCardSx,
                p: 2.25,
                height: '100%',
                ...(k.highlight && {
                  bgcolor: MC_COLORS.yellowSoft,
                  borderColor: MC_COLORS.yellowBorder,
                }),
              }}
            >
              <Typography variant="caption" sx={{ color: k.highlight ? MC_COLORS.yellowText : MC_COLORS.textSecondary, fontWeight: 700 }}>
                {k.label}
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 800, color: MC_COLORS.greenDark, my: 0.5 }}>
                {k.value}
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                {k.sub}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      {/* Frequent Issues & Cost Summary matching 16.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>ปัญหาที่พบบ่อย</Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>จากข้อมูลในฐานข้อมูล</Typography>
              </Box>
              <Box sx={{ px: 1.5, py: 0.4, borderRadius: 99, bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontSize: 12, fontWeight: 700 }}>
                {filtered.length} ใบงาน
              </Box>
            </Stack>

            <Stack spacing={1.25}>
              {frequentIssues.map((item) => (
                <Stack
                  key={item.rank}
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{
                    p: 1.5,
                    borderRadius: '12px',
                    border: `1px solid ${MC_COLORS.cardBorder}`,
                    bgcolor: item.rank === 1 ? '#f5faf6' : '#ffffff',
                  }}
                >
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Box
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        bgcolor: MC_COLORS.greenSoft,
                        color: MC_COLORS.greenText,
                        fontWeight: 800,
                        fontSize: 12.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {item.rank}
                    </Box>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.title}</Typography>
                      <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{item.category}</Typography>
                    </Box>
                  </Stack>
                  <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                    {item.count} ครั้ง
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, height: '100%' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>สรุปค่าใช้จ่ายตามช่วงเวลา</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ค่าอะไหล่รวม VAT และค่าใช้จ่ายเพิ่มเติม
            </Typography>

            <Grid container spacing={1.5} sx={{ mt: 1.5 }}>
              <Grid size={{ xs: 7 }}>
                <Box sx={{ p: 1.75, borderRadius: '12px', bgcolor: '#f8faf8', border: `1px solid ${MC_COLORS.cardBorder}` }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.textSecondary }}>
                    12 เดือนล่าสุด
                  </Typography>
                  <Stack spacing={1.5} sx={{ mt: 1.25 }}>
                    {monthlyCostSummary.map((m) => (
                      <Stack key={m.month} direction="row" justifyContent="space-between" alignItems="center">
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{m.month}</Typography>
                          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{m.jobs} งาน</Typography>
                        </Box>
                        <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                          {formatBaht(m.total)}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </Box>
              </Grid>
              <Grid size={{ xs: 5 }}>
                <Box sx={{ p: 1.75, borderRadius: '12px', bgcolor: '#f8faf8', border: `1px solid ${MC_COLORS.cardBorder}` }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.textSecondary }}>
                    รายปี
                  </Typography>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.25 }}>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{annualYear}</Typography>
                      <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{annualJobs} งาน</Typography>
                    </Box>
                    <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                      {formatBaht(annualTotal)}
                    </Typography>
                  </Stack>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Grid>
      </Grid>

      {/* Expandable History Table matching 17.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2.5 }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>รายการประวัติใบแจ้งซ่อม</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ค่าอะไหล่และค่าใช้จ่ายเพิ่มเติมแยกตามเลขใบงาน คลิกเพื่อดูรายละเอียด
            </Typography>
          </Box>
          <Box sx={{ px: 1.5, py: 0.4, borderRadius: 99, bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontSize: 12, fontWeight: 700 }}>
            พบ {filtered.length} รายการ
          </Box>
        </Stack>

        <Box sx={{ bgcolor: MC_COLORS.greenTableHead, px: 2.5, py: 1.25, display: { xs: 'none', md: 'grid' }, gridTemplateColumns: '1.1fr 2fr 1.1fr 0.9fr 1fr', fontWeight: 700, fontSize: 12.5 }}>
          <span>ใบงาน / วันที่แจ้ง</span>
          <span>ปัญหา / ผู้แจ้ง</span>
          <span>ประเภทงาน</span>
          <span>สถานะ</span>
          <Box sx={{ textAlign: 'right' }}>ค่าใช้จ่ายรวม</Box>
        </Box>

        <Stack divider={<Box sx={{ borderBottom: `1px solid ${MC_COLORS.cardBorder}` }} />}>
          {filtered.map((row) => {
            const isOpen = expandedId === row.id;
            const st = TICKET_STATUS_META[row.status];
            const rowTotal = row.partsCost + row.vatCost + row.extraCost;
            return (
              <Box key={row.id}>
                <Box
                  onClick={() => setExpandedId(isOpen ? null : row.id)}
                  sx={{
                    px: 2.5,
                    py: 1.75,
                    cursor: 'pointer',
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: '1.1fr 2fr 1.1fr 0.9fr 1fr' },
                    gap: 1.25,
                    alignItems: 'center',
                    bgcolor: isOpen ? '#f3f9f5' : '#ffffff',
                    '&:hover': { bgcolor: '#f7fbf8' },
                  }}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 800, color: MC_COLORS.greenDark, fontSize: 14 }}>{row.id}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{row.createdAt}</Typography>
                  </Box>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{row.issue}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{row.reporterName} · {row.reporterDept}</Typography>
                  </Box>
                  <Box>
                    <Box sx={{ display: 'inline-block', px: 1.25, py: 0.3, borderRadius: 99, bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontSize: 11.5, fontWeight: 700 }}>
                      {row.category}
                    </Box>
                  </Box>
                  <Box>
                    <Box sx={{ display: 'inline-block', px: 1.25, py: 0.3, borderRadius: 99, bgcolor: st.bgColor, color: st.textColor, fontSize: 11.5, fontWeight: 700 }}>
                      {st.label}
                    </Box>
                  </Box>
                  <Stack direction="row" spacing={1} alignItems="center" justifyContent={{ md: 'flex-end' }}>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, display: 'block', lineHeight: 1 }}>ค่าใช้จ่ายรวม</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                        {formatBaht(rowTotal)}
                      </Typography>
                    </Box>
                    <Iconify icon={isOpen ? 'eva:arrow-ios-upward-fill' : 'eva:arrow-ios-downward-fill'} width={16} />
                  </Stack>
                </Box>

                <Collapse in={isOpen}>
                  <Box sx={{ px: { xs: 2, md: 2.5 }, py: 2.5, bgcolor: '#f3f9f5', borderTop: `1px solid ${MC_COLORS.greenBorder}` }}>
                    <Grid container spacing={1.5}>
                      {[
                        { label: 'อาการที่พบ', value: row.issue },
                        { label: 'ช่างผู้รับผิดชอบหลัก', value: row.technicianName },
                        { label: 'ผู้ปฏิบัติงานร่วม', value: row.workingWith || 'ไม่มี' },
                        { label: 'ระดับความเร่งด่วน', value: row.urgency ?? (row.critical ? 'วิกฤต' : 'ปกติ') },
                        { label: 'วันที่ปิดงาน', value: row.closedAt || '-' },
                      ].map((info) => (
                        <Grid key={info.label} size={{ xs: 12, sm: 6, md: 2.4 }}>
                          <Box sx={{ height: '100%', p: 1.5, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#ffffff' }}>
                            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 700, display: 'block' }}>
                              {info.label}
                            </Typography>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: MC_COLORS.textPrimary, mt: 0.25, wordBreak: 'break-word' }}>
                              {info.value}
                            </Typography>
                          </Box>
                        </Grid>
                      ))}
                    </Grid>

                    <Box
                      sx={{
                        mt: 2,
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)' },
                        gap: 1.25,
                      }}
                    >
                      {[
                        { label: 'ค่าอะไหล่ก่อน VAT', value: row.partsCost },
                        { label: 'VAT อะไหล่', value: row.vatCost },
                        { label: 'ค่าอะไหล่รวมซ่อม', value: row.partsCost + row.vatCost },
                        { label: 'ค่าแรง', value: row.laborCost ?? 0 },
                        { label: 'ค่า Service ภายนอก', value: row.externalServiceCost ?? 0 },
                        { label: 'ค่าเดินทาง', value: row.travelCost ?? 0 },
                        { label: 'ค่าผู้รับเหมา', value: row.vendorCost ?? 0 },
                        {
                          label: 'ค่าใช้จ่ายอื่น',
                          value: Math.max(
                            row.extraCost -
                              (row.laborCost ?? 0) -
                              (row.externalServiceCost ?? 0) -
                              (row.travelCost ?? 0) -
                              (row.vendorCost ?? 0),
                            0
                          ),
                        },
                      ].map((cost) => (
                        <Stack
                          key={cost.label}
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          sx={{ px: 1.75, py: 1.25, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#fbfcfb' }}
                        >
                          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{cost.label}</Typography>
                          <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
                            {formatBaht(cost.value)}
                          </Typography>
                        </Stack>
                      ))}
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        sx={{
                          gridColumn: { xs: 'auto', md: '1 / -1' },
                          px: 2,
                          py: 1.5,
                          borderRadius: '12px',
                          bgcolor: MC_COLORS.yellowSoft,
                          border: `1px solid ${MC_COLORS.yellowBorder}`,
                        }}
                      >
                        <Typography variant="body2" sx={{ fontWeight: 700, color: MC_COLORS.yellowText }}>ค่าใช้จ่ายรวมทั้งสิ้น</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.yellowText }}>
                          {formatBaht(rowTotal)}
                        </Typography>
                      </Stack>
                    </Box>

                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 2.5, mb: 1 }}>
                      อะไหล่ที่เปลี่ยนในรอบนี้
                    </Typography>
                    {(() => {
                      const parts = initialMaterialRequests.filter((m) => m.jobId === row.id);
                      if (!parts.length) {
                        return (
                          <Box sx={{ py: 2, px: 2, borderRadius: '12px', bgcolor: '#ffffff', border: `1px solid ${MC_COLORS.cardBorder}`, textAlign: 'center' }}>
                            <Typography variant="body2" sx={{ color: MC_COLORS.textMuted }}>ไม่มีการบันทึกอะไหล่ในงานนี้</Typography>
                          </Box>
                        );
                      }
                      return (
                        <Stack spacing={1}>
                          {parts.map((p) => (
                            <Stack
                              key={p.id}
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              sx={{ px: 1.75, py: 1.25, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#ffffff' }}
                            >
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{p.partName}</Typography>
                                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{p.partCode} · {p.id}</Typography>
                              </Box>
                              <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                                {p.qty} {p.unit}
                              </Typography>
                            </Stack>
                          ))}
                        </Stack>
                      );
                    })()}

                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 2.5, mb: 1 }}>
                      ประวัติการตรวจสอบและแก้ไข
                    </Typography>
                    {(row.repairLogs?.length ?? 0) === 0 ? (
                      <Box sx={{ py: 2, px: 2, borderRadius: '12px', bgcolor: '#ffffff', border: `1px solid ${MC_COLORS.cardBorder}`, textAlign: 'center' }}>
                        <Typography variant="body2" sx={{ color: MC_COLORS.textMuted }}>ยังไม่มีบันทึกการตรวจสอบ</Typography>
                      </Box>
                    ) : (
                      <Stack spacing={1}>
                        {row.repairLogs?.map((log) => (
                          <Box
                            key={log.id}
                            sx={{ px: 1.75, py: 1.25, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#ffffff' }}
                          >
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{log.by}</Typography>
                            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                              {log.at}
                            </Typography>
                            <Typography variant="body2" sx={{ mt: 0.5 }}>{log.detail}</Typography>
                          </Box>
                        ))}
                      </Stack>
                    )}

                    {(row.reporterSignatureUrl || row.inspectionResult) && (
                      <>
                        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 2.5, mb: 1 }}>
                          ผลการตรวจรับของผู้แจ้ง
                        </Typography>
                        <Box sx={{ p: 1.75, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#ffffff' }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {row.inspectionResult === 'accepted' ? 'ตรวจรับผ่าน' : row.inspectionResult === 'rejected' ? 'ตรวจรับไม่ผ่าน' : '-'}
                            {row.reporterSignatureName ? ` · ${row.reporterSignatureName}` : ''}
                          </Typography>
                          {row.inspectionNote && (
                            <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textSecondary, mt: 0.5 }}>
                              {row.inspectionNote}
                            </Typography>
                          )}
                          {row.reporterSignatureUrl && (
                            <Box
                              component="img"
                              src={row.reporterSignatureUrl}
                              alt="ลายเซ็นผู้แจ้งตรวจรับ"
                              sx={{ display: 'block', mt: 1, maxWidth: 240, maxHeight: 90, objectFit: 'contain', border: `1px solid ${MC_COLORS.cardBorder}`, borderRadius: '8px', bgcolor: '#fff' }}
                            />
                          )}
                        </Box>
                      </>
                    )}
                  </Box>
                </Collapse>
              </Box>
            );
          })}
        </Stack>
      </Box>
    </McPageShell>
  );
}
