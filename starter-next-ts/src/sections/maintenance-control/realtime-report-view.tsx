'use client';

import { useMemo, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LinearProgress from '@mui/material/LinearProgress';

import { Iconify } from 'src/components/iconify';

import { type RepairTicket } from './mock-data';
import { McPageShell } from './components/mc-shell';
import { McDonutChart } from './components/mc-charts';
import { TicketDetailModal } from './components/ticket-detail-modal';
import { saveManpowerSettings, saveLineReportSnapshot } from './actions';
import { MonthlySummaryDocument } from './report-export/templates/monthly-summary-document';
import { PdfReportDocument, ReportPngDocument } from './report-export/templates/report-document';
import { ExecutiveDashboardDocument } from './report-export/templates/executive-dashboard-document';
import {
  mountHidden,
  downloadXlsx,
  downloadNodeAsPng,
  downloadPdfFromRoot,
} from './report-export/render';
import {
  mcCardSx,
  MC_COLORS,
  mcDarkBtnSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  type TicketStatus,
  TICKET_STATUS_META,
} from './theme';
import {
  buildExcelRows,
  CATEGORY_COLORS,
  formatThaiMonth,
  type SectionKey,
  buildLineSummary,
  filterReportTickets,
  formatFileTimestamp,
  computeDashboardData,
  REPORT_SECTION_OPTIONS,
  computeMonthlySummaryData,
} from './report-export/report-metrics';

// ----------------------------------------------------------------------

const REPORT_STATUS_OPTIONS: { value: 'all' | TicketStatus; label: string }[] = [
  { value: 'all', label: 'ทั้งหมด' },
  ...(Object.entries(TICKET_STATUS_META) as [
    TicketStatus,
    (typeof TICKET_STATUS_META)[TicketStatus],
  ][]).map(([value, meta]) => ({ value, label: meta.label })),
];

export function RealtimeReportView({
  initialTickets,
  initialManpower,
}: {
  initialTickets: RepairTicket[];
  initialManpower?: { techCount: number; asrsCount: number };
}) {
  const [tickets, setTickets] = useState<RepairTicket[]>(initialTickets);
  const [periodType, setPeriodType] = useState('monthly');
  const [month, setMonth] = useState('2026-12');
  const [section, setSection] = useState('all');
  const [techCount, setTechCount] = useState(initialManpower?.techCount ?? 2);
  const [asrsCount, setAsrsCount] = useState(initialManpower?.asrsCount ?? 2);
  const [lineText, setLineText] = useState(() =>
    buildLineSummary({
      tickets: initialTickets,
      month: '2026-12',
      section: 'all',
      manpower: {
        techCount: initialManpower?.techCount ?? 2,
        asrsCount: initialManpower?.asrsCount ?? 2,
      },
    })
  );
  const [toast, setToast] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const [selected, setSelected] = useState<RepairTicket | null>(null);
  const [reportPeriod, setReportPeriod] = useState<'all' | 'monthly' | 'range'>('all');
  const [reportMonth, setReportMonth] = useState('2026-12');
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');
  const [reportSection, setReportSection] = useState<string>('all');
  const [reportStatus, setReportStatus] = useState<'all' | TicketStatus>('all');
  const [reportCategory, setReportCategory] = useState<string>('all');

  const CATEGORY_SUMMARY = useMemo(() => {
    const counts = new Map<string, number>();
    tickets.forEach((t) => counts.set(t.category, (counts.get(t.category) ?? 0) + 1));
    const total = tickets.length || 1;
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count], idx) => ({
        name,
        count,
        percent: Math.round((count / total) * 100),
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      }));
  }, [tickets]);
  const totalCategoryCount = CATEGORY_SUMMARY.reduce((acc, c) => acc + c.count, 0);

  const reportCategoryOptions = useMemo(
    () => Array.from(new Set(tickets.map((t) => t.category))).sort(),
    [tickets]
  );

  const reportTickets = useMemo(
    () =>
      filterReportTickets(tickets, {
        period: reportPeriod,
        month: reportMonth,
        from: reportFrom,
        to: reportTo,
        section: reportSection as SectionKey,
        status: reportStatus,
        category: reportCategory,
      }),
    [
      tickets,
      reportPeriod,
      reportMonth,
      reportFrom,
      reportTo,
      reportSection,
      reportStatus,
      reportCategory,
    ]
  );

  const generatedLineText = useMemo(
    () =>
      buildLineSummary({
        tickets,
        month,
        section: section as SectionKey,
        manpower: { techCount, asrsCount },
      }),
    [tickets, month, section, techCount, asrsCount]
  );

  useEffect(() => {
    setLineText(generatedLineText);
  }, [generatedLineText]);

  const reportPeriodLabel =
    reportPeriod === 'monthly'
      ? formatThaiMonth(reportMonth)
      : reportPeriod === 'range'
        ? reportFrom || reportTo
          ? `${reportFrom || '...'} – ${reportTo || '...'}`
          : 'ทุกช่วงวันที่'
        : 'ทุกช่วงเวลา';
  const reportSectionLabel =
    REPORT_SECTION_OPTIONS.find((opt) => opt.value === reportSection)?.label ??
    'รวมทั้งแผนกเทคนิค';
  const reportStatusLabel =
    reportStatus === 'all' ? 'ทั้งหมด' : TICKET_STATUS_META[reportStatus].label;

  const closedJobsCount = tickets.filter((t) => t.status === 'closed').length;
  const inProgressCount = tickets.filter((t) => t.status !== 'closed' && t.status !== 'cancelled').length;
  const closedPercent = tickets.length ? Math.round((closedJobsCount / tickets.length) * 100) : 0;
  const overallOpen = tickets.length - closedJobsCount;

  const sectionCards = useMemo(() => {
    const map = new Map<string, { total: number; closed: number }>();
    tickets.forEach((t) => {
      const cur = map.get(t.section) ?? { total: 0, closed: 0 };
      cur.total += 1;
      if (t.status === 'closed') cur.closed += 1;
      map.set(t.section, cur);
    });
    const cards: {
      title: string;
      pct: string;
      meta: string;
      bg: string;
      border: string;
      color: string;
    }[] = Array.from(map.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 2)
      .map(([name, stat], idx) => ({
        title: name === '-' ? 'ไม่ระบุส่วนงาน' : name,
        pct: stat.total ? `${Math.round((stat.closed / stat.total) * 100)}%` : '0%',
        meta: `ทั้งหมด ${stat.total} งาน · ปิดแล้ว ${stat.closed} · คงค้าง ${stat.total - stat.closed}`,
        bg: idx === 0 ? '#f1faf4' : MC_COLORS.purpleSoft,
        border: idx === 0 ? '#c6e6d3' : MC_COLORS.purpleBorder,
        color: idx === 0 ? MC_COLORS.greenPrimary : MC_COLORS.purpleText,
      }));
    cards.push({
      title: 'รวมทั้งแผนกเทคนิค',
      pct: `${closedPercent}%`,
      meta: `ทั้งหมด ${tickets.length} งาน · ปิดแล้ว ${closedJobsCount} · กำลังพล ${techCount + asrsCount} คน · คงค้าง ${overallOpen}`,
      bg: '#fff9e6',
      border: MC_COLORS.yellowBorder,
      color: '#9c6e00',
    });
    return cards;
  }, [tickets, closedPercent, closedJobsCount, overallOpen, techCount, asrsCount]);

  const handleSaveManpower = async () => {
    const res = await saveManpowerSettings({ techCount, asrsCount });
    if (!res.ok) {
      setToast(res.error);
    }
  };

  const monthRange = (() => {
    if (/^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split('-').map(Number);
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return {
        from: `${month}-01`,
        to: `${month}-${String(last).padStart(2, '0')}`,
      };
    }
    return { from: '', to: '' };
  })();

  const runExport = async (key: string, successMessage: string, task: () => Promise<void>) => {
    if (exporting) return;
    setExporting(key);
    try {
      await task();
      setToast(successMessage);
    } catch (error) {
      setToast(`ส่งออกไม่สำเร็จ: ${error instanceof Error ? error.message : 'เกิดข้อผิดพลาด'}`);
    } finally {
      setExporting(null);
    }
  };

  const getReportDocProps = (generatedAt: Date) => ({
    tickets: reportTickets,
    generatedAt,
    periodLabel: reportPeriodLabel,
    sectionKey: reportSection as SectionKey,
    manpower: { techCount, asrsCount },
  });

  const handleTopAction = async (key: string, label: string) => {
    if (key === 'line') {
      await handleCopyLine();
      return;
    }

    if (key === 'excel') {
      await runExport('excel', 'ส่งออก Excel แล้ว', async () => {
        await downloadXlsx(
          buildExcelRows(reportTickets),
          `maintenance-jobs_${formatFileTimestamp(new Date())}.xlsx`
        );
      });
      return;
    }

    if (key === 'report-png') {
      await runExport('report-png', 'ดาวน์โหลดรูป PNG แล้ว', async () => {
        const generatedAt = new Date();
        const { root, cleanup } = await mountHidden(
          <ReportPngDocument {...getReportDocProps(generatedAt)} />,
          1600
        );
        try {
          await downloadNodeAsPng(root, {
            width: 1600,
            height: root.scrollHeight,
            fileName: `realtime-report_${formatFileTimestamp(generatedAt)}.png`,
          });
        } finally {
          cleanup();
        }
      });
      return;
    }

    if (key === 'report-pdf') {
      await runExport('report-pdf', 'ส่งออก PDF แล้ว', async () => {
        const generatedAt = new Date();
        const { root, cleanup } = await mountHidden(
          <PdfReportDocument {...getReportDocProps(generatedAt)} />,
          1275
        );
        try {
          await downloadPdfFromRoot(root, `realtime-report_${formatFileTimestamp(generatedAt)}.pdf`);
        } finally {
          cleanup();
        }
      });
      return;
    }

    if (key === 'monthly-png') {
      await runExport('monthly-png', 'ดาวน์โหลดสรุปเดือน PNG แล้ว', async () => {
        const data = computeMonthlySummaryData({
          tickets,
          month,
          section: section as SectionKey,
        });
        const { root, cleanup } = await mountHidden(<MonthlySummaryDocument data={data} />, 1920);
        try {
          await downloadNodeAsPng(root, {
            width: 1920,
            height: 1080,
            fileName: `monthly-summary_${month}.png`,
          });
        } finally {
          cleanup();
        }
      });
      return;
    }

    if (key === 'dashboard') {
      await runExport('dashboard', 'ดาวน์โหลด Dashboard ผู้บริหาร แล้ว', async () => {
        const data = computeDashboardData({
          tickets,
          month,
          section: section as SectionKey,
          manpower: { techCount, asrsCount },
        });
        const { root, cleanup } = await mountHidden(<ExecutiveDashboardDocument data={data} />, 1920);
        try {
          await downloadNodeAsPng(root, {
            width: 1920,
            height: 1080,
            fileName: `executive-dashboard_${month}.png`,
          });
        } finally {
          cleanup();
        }
      });
      return;
    }

    setToast(`โหมด Mockup: ${label}`);
  };

  const handleCopyLine = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(lineText).catch(() => {});
    }
    const res = await saveLineReportSnapshot({
      content: lineText,
      periodType,
      periodFrom: monthRange.from,
      periodTo: monthRange.to,
      section,
      filters: { month, section, techCount, asrsCount, periodType },
    });
    setToast(
      res.ok
        ? 'คัดลอกข้อความสรุป KPI สำหรับส่ง LINE และบันทึก snapshot แล้ว'
        : `คัดลอกแล้ว แต่บันทึก snapshot ไม่สำเร็จ: ${res.error}`
    );
  };

  return (
    <McPageShell
      title="รายงาน Real-time แยกประเภทงาน"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* Top Filter & Manpower Strip matching 09.png */}
      <Stack spacing={1.5} sx={{ mb: 2.5 }}>
        <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap alignItems="center">
          <Select
            size="small"
            value={periodType}
            onChange={(e) => setPeriodType(e.target.value)}
            sx={{ minWidth: 120, borderRadius: '10px', bgcolor: '#ffffff' }}
          >
            <MenuItem value="monthly">รายเดือน</MenuItem>
            <MenuItem value="daily">รายวัน</MenuItem>
            <MenuItem value="yearly">รายปี</MenuItem>
          </Select>

          <TextField
            size="small"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#ffffff' } }}
          />

          <Typography variant="subtitle1" sx={{ fontWeight: 800, px: 1 }}>
            ธันวาคม 2569
          </Typography>

          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
            ส่วนงาน
          </Typography>

          <Select
            size="small"
            value={section}
            onChange={(e) => setSection(e.target.value)}
            sx={{ minWidth: 185, borderRadius: '10px', bgcolor: '#ffffff' }}
          >
            <MenuItem value="all">รวมทั้งแผนกเทคนิค</MenuItem>
            <MenuItem value="maint">ส่วนงานซ่อมบำรุงเทคนิค</MenuItem>
            <MenuItem value="asrs">ส่วนงาน Support ASRS</MenuItem>
          </Select>

          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              px: 1.5,
              py: 0.5,
              borderRadius: '10px',
              bgcolor: '#eef9f2',
              border: '1px solid #bce2cb',
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.greenText }}>
              กำลังพลเทคนิคซ่อมบำรุง
            </Typography>
            <TextField
              size="small"
              type="number"
              value={techCount}
              onChange={(e) => setTechCount(Number(e.target.value) || 1)}
              onBlur={handleSaveManpower}
              sx={{
                width: 60,
                '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#ffffff', height: 30 },
              }}
            />
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              คน
            </Typography>
          </Box>

          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              px: 1.5,
              py: 0.5,
              borderRadius: '10px',
              bgcolor: MC_COLORS.purpleSoft,
              border: `1px solid ${MC_COLORS.purpleBorder}`,
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.purpleText }}>
              กำลังพลเทคนิค Support ASRS
            </Typography>
            <TextField
              size="small"
              type="number"
              value={asrsCount}
              onChange={(e) => setAsrsCount(Number(e.target.value) || 1)}
              onBlur={handleSaveManpower}
              sx={{
                width: 60,
                '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#ffffff', height: 30 },
              }}
            />
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              คน
            </Typography>
          </Box>
        </Stack>

        <Grid container spacing={1.25}>
          {[
            { key: 'line', label: 'สรุป KPI ส่ง LINE', icon: 'solar:file-text-bold' as const, dark: false },
            { key: 'report-png', label: 'ดาวน์โหลดรูป PNG', icon: 'solar:download-bold' as const, dark: false },
            { key: 'report-pdf', label: 'ส่งออก PDF', icon: 'eva:cloud-download-fill' as const, dark: false },
            { key: 'monthly-png', label: 'ดาวน์โหลดสรุปเดือน PNG', icon: 'solar:inbox-in-bold' as const, dark: false },
            { key: 'excel', label: 'ส่งออก Excel', icon: 'solar:chart-square-outline' as const, dark: false },
            { key: 'dashboard', label: 'Dashboard ผู้บริหาร', icon: 'solar:monitor-bold' as const, dark: true },
          ].map((btn) => (
            <Grid key={btn.key} size={{ xs: 6, sm: 4, lg: 2 }}>
              <Button
                fullWidth
                size="small"
                disabled={exporting !== null}
                startIcon={<Iconify icon={btn.icon} width={16} />}
                onClick={() => {
                  void handleTopAction(btn.key, btn.label);
                }}
                sx={btn.dark ? { ...mcDarkBtnSx, py: 1 } : { ...mcOutlinedBtnSx, color: MC_COLORS.greenText, py: 1 }}
              >
                {btn.label}
              </Button>
            </Grid>
          ))}
        </Grid>
      </Stack>

      {/* LINE Executive Report Card matching 09-10.png */}
      <Box
        sx={{
          ...mcCardSx,
          p: 3,
          mb: 3,
          background: 'linear-gradient(180deg, #fffdf4 0%, #f7fbf8 100%)',
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={1.5}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.08em' }}>
              MONTHLY KPI · LINE EXECUTIVE REPORT
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.25 }}>
              สรุป KPI ประจำเดือน สำหรับส่ง LINE
            </Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ระบบเรียบเรียงจากข้อมูลงานจริงในระบบ สามารถแก้ไขข้อความก่อนคัดลอกส่งทาง LINE ได้
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Iconify icon="solar:restart-bold" width={16} />}
              onClick={() => {
                setLineText(generatedLineText);
                setToast('สร้างข้อความสรุปใหม่แล้ว');
              }}
              sx={mcOutlinedBtnSx}
            >
              สร้างใหม่
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Iconify icon="solar:download-bold" width={16} />}
              onClick={() => setToast('จำลองการดาวน์โหลดเอกสารรายงาน')}
              sx={mcOutlinedBtnSx}
            >
              ดาวน์โหลดเอกสาร
            </Button>
            <Button
              size="small"
              variant="contained"
              startIcon={<Iconify icon="solar:copy-bold" width={16} />}
              onClick={handleCopyLine}
              sx={mcDarkBtnSx}
            >
              คัดลอกสำหรับ LINE
            </Button>
          </Stack>
        </Stack>

        <TextField
          fullWidth
          multiline
          minRows={10}
          value={lineText}
          onChange={(e) => setLineText(e.target.value)}
          sx={{
            '& .MuiOutlinedInput-root': {
              bgcolor: '#ffffff',
              borderRadius: '14px',
              fontSize: 13.5,
              lineHeight: 1.7,
            },
          }}
        />
      </Box>

      {/* Export Job Document Report Card matching 11-12.png */}
      <Box sx={{ ...mcCardSx, p: 3, mb: 3, bgcolor: '#fdfdf7' }}>
        <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.08em' }}>
          EXPORT JOB DOCUMENT REPORT
        </Typography>
        <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.25 }}>
          ส่งออกรายงานใบแจ้งซ่อมพร้อมรูปภาพ
        </Typography>
        <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
          กำหนดวันที่หรือเดือน สถานะ และประเภทงานได้จากหัวข้อนี้โดยตรง
        </Typography>

        <Box sx={{ p: 2, mt: 2, borderRadius: '14px', bgcolor: '#ffffff', border: `1px solid ${MC_COLORS.cardBorder}` }}>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Select
              size="small"
              value={reportPeriod}
              onChange={(e) => setReportPeriod(e.target.value as 'all' | 'monthly' | 'range')}
              sx={{ minWidth: 130, borderRadius: '10px' }}
            >
              <MenuItem value="all">ทั้งหมด</MenuItem>
              <MenuItem value="monthly">รายเดือน</MenuItem>
              <MenuItem value="range">ช่วงวันที่</MenuItem>
            </Select>
            {reportPeriod === 'monthly' && (
              <TextField
                size="small"
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            )}
            {reportPeriod === 'range' && (
              <>
                <TextField
                  size="small"
                  type="date"
                  label="จากวันที่"
                  value={reportFrom}
                  onChange={(e) => setReportFrom(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
                <TextField
                  size="small"
                  type="date"
                  label="ถึงวันที่"
                  value={reportTo}
                  onChange={(e) => setReportTo(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </>
            )}
            <Box sx={{ px: 1.75, py: 0.75, borderRadius: '10px', bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontWeight: 700, fontSize: 13 }}>
              {reportPeriodLabel}
            </Box>
          </Stack>
        </Box>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.5}
          alignItems={{ md: 'flex-end' }}
          justifyContent="space-between"
          sx={{ mt: 2 }}
        >
          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ส่วนงาน</Typography>
              <Select
                size="small"
                value={reportSection}
                onChange={(e) => setReportSection(e.target.value)}
                sx={{ minWidth: 170, borderRadius: '10px', bgcolor: '#ffffff' }}
              >
                {REPORT_SECTION_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                ))}
              </Select>
            </Box>
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>สถานะงาน</Typography>
              <Select
                size="small"
                value={reportStatus}
                onChange={(e) => setReportStatus(e.target.value as 'all' | TicketStatus)}
                sx={{ minWidth: 120, borderRadius: '10px', bgcolor: '#ffffff' }}
              >
                {REPORT_STATUS_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                ))}
              </Select>
            </Box>
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ประเภทงาน</Typography>
              <Select
                size="small"
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value)}
                sx={{ minWidth: 140, borderRadius: '10px', bgcolor: '#ffffff' }}
              >
                <MenuItem value="all">ทุกประเภทงาน</MenuItem>
                {reportCategoryOptions.map((category) => (
                  <MenuItem key={category} value={category}>{category}</MenuItem>
                ))}
              </Select>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.25} alignItems="center">
            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
              พบ {reportTickets.length} Job
            </Typography>
            <Button
              variant="contained"
              startIcon={<Iconify icon="eva:cloud-download-fill" width={18} />}
              onClick={() => setToast('จำลองการส่งออกรายงาน PDF')}
              sx={mcDarkBtnSx}
            >
              Export PDF
            </Button>
            <Button
              variant="contained"
              startIcon={<Iconify icon="solar:download-bold" width={18} />}
              onClick={() => setToast('จำลองการส่งออกรูปภาพ')}
              sx={mcPrimaryBtnSx}
            >
              Export รูปภาพ
            </Button>
          </Stack>
        </Stack>

        {/* Preview Doc Card matching 12.png */}
        <Box
          sx={{
            mt: 2.5,
            p: 2.5,
            borderRadius: '16px',
            bgcolor: '#ffffff',
            border: `1px solid ${MC_COLORS.cardBorder}`,
            maxHeight: { xs: 480, md: 640 },
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            scrollbarWidth: 'thin',
            scrollbarColor: `${MC_COLORS.greenMid} #eef2ee`,
            '&::-webkit-scrollbar': { width: 8 },
            '&::-webkit-scrollbar-track': { bgcolor: '#eef2ee', borderRadius: 99 },
            '&::-webkit-scrollbar-thumb': {
              bgcolor: MC_COLORS.greenMid,
              borderRadius: 99,
            },
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                component="img"
                src="/logo/global-logo.png"
                alt="Global House"
                sx={{ width: 100, height: 'auto', display: 'block', flexShrink: 0 }}
              />
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>รายงานใบแจ้งซ่อมพร้อมรูปภาพ</Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                  ศูนย์กระจายสินค้า · {reportPeriodLabel} · {reportSectionLabel} · {reportStatusLabel}
                  {reportCategory !== 'all' ? ` · ${reportCategory}` : ''}
                </Typography>
              </Box>
            </Stack>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: MC_COLORS.greenDark, whiteSpace: 'nowrap' }}>
              {reportTickets.length} Job
            </Typography>
          </Stack>

          {reportTickets.length === 0 ? (
            <Box
              sx={{
                py: 6,
                borderRadius: '12px',
                border: `1px dashed ${MC_COLORS.cardBorder}`,
                textAlign: 'center',
                color: MC_COLORS.textSecondary,
                fontWeight: 600,
              }}
            >
              ไม่พบงานตามเงื่อนไขที่เลือก
            </Box>
          ) : (
            <Stack spacing={2}>
              {reportTickets.map((ticket) => {
                const st = TICKET_STATUS_META[ticket.status];
                return (
                  <Box
                    key={ticket.id}
                    sx={{
                      p: 2,
                      borderRadius: '12px',
                      border: `1px solid ${MC_COLORS.cardBorder}`,
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ pb: 1.5, borderBottom: `3px solid ${MC_COLORS.yellowPrimary}`, mb: 2 }}>
                      <Box>
                        <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                          {ticket.id}
                        </Typography>
                        <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                          {ticket.category} · {ticket.section}
                        </Typography>
                      </Box>
                      <Box
                        sx={{
                          px: 1.5,
                          py: 0.4,
                          borderRadius: 99,
                          bgcolor: st.bgColor,
                          color: st.textColor,
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {st.label}
                      </Box>
                    </Stack>

                    <Grid container spacing={1.25} sx={{ mb: 2 }}>
                      {[
                        { label: 'วันที่แจ้ง', value: ticket.createdAt },
                        { label: 'ผู้แจ้ง / แผนก', value: `${ticket.reporterName} · ${ticket.reporterDept}` },
                        { label: 'สถานที่ / อุปกรณ์', value: ticket.location },
                        { label: 'ช่างผู้รับงาน', value: ticket.technicianName },
                        { label: 'วันที่รับงาน', value: ticket.acceptedAt || '-' },
                        { label: 'วันที่ปิดงาน', value: ticket.closedAt || '-' },
                      ].map((cell) => (
                        <Grid key={cell.label} size={{ xs: 12, sm: 6 }}>
                          <Box sx={{ p: 1.25, borderRadius: '10px', bgcolor: '#f6f8f6' }}>
                            <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{cell.label}</Typography>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{cell.value}</Typography>
                          </Box>
                        </Grid>
                      ))}
                      <Grid size={{ xs: 12 }}>
                        <Box sx={{ p: 1.25, borderRadius: '10px', bgcolor: '#f6f8f6' }}>
                          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>ปัญหาที่แจ้ง</Typography>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{ticket.issue}</Typography>
                        </Box>
                      </Grid>
                    </Grid>

                    <Grid container spacing={2}>
                      {[
                        { type: 'reporter_photo' as const, placeholder: 'ไม่มีรูปแจ้งซ่อม', label: 'รูปแจ้งซ่อม' },
                        { type: 'closing_photo' as const, placeholder: 'ยังไม่มีรูปปิดงาน', label: 'รูปหลังซ่อม / ปิดงาน' },
                      ].map((slot) => {
                        const photos = (ticket.photos ?? []).filter((photo) => photo.type === slot.type);
                        return (
                          <Grid key={slot.type} size={{ xs: 12, sm: 6 }}>
                            {photos.length > 0 ? (
                              <Box
                                sx={{
                                  display: 'grid',
                                  gridTemplateColumns:
                                    photos.length > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
                                  gap: 1,
                                }}
                              >
                                {photos.map((photo) => (
                                  <Box
                                    key={photo.id}
                                    component="img"
                                    src={photo.url}
                                    alt={photo.fileName || slot.label}
                                    sx={{
                                      width: '100%',
                                      height: photos.length > 1 ? 110 : 150,
                                      objectFit: 'cover',
                                      borderRadius: '12px',
                                      border: `1px solid ${MC_COLORS.cardBorder}`,
                                      bgcolor: '#eef1ef',
                                      display: 'block',
                                    }}
                                  />
                                ))}
                              </Box>
                            ) : (
                              <Box
                                sx={{
                                  height: 150,
                                  borderRadius: '12px',
                                  bgcolor: '#eef1ef',
                                  border: `1px solid ${MC_COLORS.cardBorder}`,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: MC_COLORS.textMuted,
                                  fontWeight: 600,
                                }}
                              >
                                {slot.placeholder}
                              </Box>
                            )}
                            <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', mt: 0.75, fontWeight: 700 }}>
                              {slot.label}
                            </Typography>
                          </Grid>
                        );
                      })}
                    </Grid>
                  </Box>
                );
              })}
            </Stack>
          )}
        </Box>
      </Box>

      {/* Dark Green REAL-TIME REPORT Bar matching 13.png */}
      <Box
        sx={{
          bgcolor: MC_COLORS.greenDark,
          color: '#ffffff',
          borderRadius: '16px',
          px: 2.5,
          py: 1.5,
          mb: 2,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Typography sx={{ fontWeight: 800, fontSize: 13, letterSpacing: '0.06em' }}>
          <Box component="span" sx={{ color: '#4ade80', mr: 1 }}>●</Box>
          REAL-TIME REPORT
        </Typography>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box sx={{ px: 2, py: 0.75, borderRadius: '10px', bgcolor: '#ffffff', color: MC_COLORS.textPrimary, fontSize: 13, fontWeight: 700 }}>
            ธันวาคม 2569 · รวมทั้งแผนกเทคนิค
          </Box>
          <Typography variant="caption" sx={{ opacity: 0.8 }}>อัปเดตอัตโนมัติทุก 30 วินาที</Typography>
        </Stack>
      </Box>

      {/* 3 White KPIs + 3 Colored % Cards matching 13.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          { label: 'งานทั้งหมด', value: tickets.length, sub: 'รายการ' },
          { label: 'กำลังดำเนินการ', value: inProgressCount, sub: `${tickets.length ? Math.round((inProgressCount / tickets.length) * 100) : 0}% ของงานทั้งหมด` },
          { label: 'ปิดงานสำเร็จ', value: closedJobsCount, sub: `ประสิทธิภาพ ${closedPercent}%` },
        ].map((k) => (
          <Grid key={k.label} size={{ xs: 12, md: 4 }}>
            <Box sx={{ ...mcCardSx, p: 2.5 }}>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>{k.label}</Typography>
              <Typography variant="h3" sx={{ fontWeight: 800, my: 0.5 }}>{k.value}</Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.greenMid, fontWeight: 600 }}>{k.sub}</Typography>
            </Box>
          </Grid>
        ))}

        {sectionCards.map((c) => (
          <Grid key={c.title} size={{ xs: 12, md: 4 }}>
            <Box sx={{ p: 2.5, borderRadius: '16px', bgcolor: c.bg, border: `1.5px solid ${c.border}` }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                <Box>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>เปอร์เซ็นต์งาน</Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800, color: c.color }}>{c.title}</Typography>
                </Box>
                <Typography variant="h4" sx={{ fontWeight: 800, color: c.color }}>{c.pct}</Typography>
              </Stack>
              <Typography variant="caption" sx={{ display: 'block', mt: 1.25, color: MC_COLORS.textSecondary, fontWeight: 600 }}>
                {c.meta}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      {/* Bar & Donut Charts matching 13.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, height: '100%' }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>ปริมาณงานแยกตามประเภท</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ข้อมูลแบบ Real-time · ธันวาคม 2569 · รวมทั้งแผนกเทคนิค
            </Typography>
            <Stack spacing={2} sx={{ mt: 2.5 }}>
              {CATEGORY_SUMMARY.map((cat) => (
                <Stack key={cat.name} direction="row" spacing={1.5} alignItems="center">
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: cat.color, flexShrink: 0 }} />
                  <Typography variant="body2" sx={{ width: 150, fontWeight: 600, flexShrink: 0 }}>
                    {cat.name}
                  </Typography>
                  <Box sx={{ flexGrow: 1 }}>
                    <LinearProgress
                      variant="determinate"
                      value={cat.percent}
                      sx={{
                        height: 10,
                        borderRadius: 99,
                        bgcolor: '#edf1ee',
                        '& .MuiLinearProgress-bar': { bgcolor: cat.color, borderRadius: 99 },
                      }}
                    />
                  </Box>
                  <Typography variant="body2" sx={{ width: 26, textAlign: 'right', fontWeight: 800 }}>
                    {cat.count}
                  </Typography>
                  <Typography variant="caption" sx={{ width: 34, textAlign: 'right', color: MC_COLORS.textSecondary }}>
                    {cat.percent}%
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, height: '100%' }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>สัดส่วนประเภทงาน</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ภาพรวมทุกสถานะ
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} alignItems="center" justifyContent="center" sx={{ mt: 2.5 }}>
              <McDonutChart
                size={156}
                thickness={22}
                trackColor="#edf1ee"
                textColor={MC_COLORS.textPrimary}
                subTextColor={MC_COLORS.textSecondary}
                centerLabel={`${totalCategoryCount}`}
                centerSublabel="งานทั้งหมด"
                segments={CATEGORY_SUMMARY.map((c) => ({ value: c.count, color: c.color, label: c.name }))}
              />
              <Stack spacing={1} sx={{ minWidth: 155 }}>
                {CATEGORY_SUMMARY.map((c) => (
                  <Stack key={c.name} direction="row" justifyContent="space-between" alignItems="center" spacing={1.5}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: c.color }} />
                      <Typography variant="caption" sx={{ fontWeight: 600 }}>{c.name}</Typography>
                    </Stack>
                    <Typography variant="caption" sx={{ fontWeight: 800 }}>{c.count}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Stack>
          </Box>
        </Grid>
      </Grid>

      {/* Live Feed matching 14.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2.5, borderBottom: `1px solid ${MC_COLORS.cardBorder}` }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>รายการงาน Real-time</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              แสดงงานทุกประเภทและสถานะล่าสุด
            </Typography>
          </Box>
          <Box sx={{ px: 1.5, py: 0.4, borderRadius: 99, bgcolor: '#e6f7ed', color: '#15803d', fontSize: 11.5, fontWeight: 800 }}>
            ● LIVE
          </Box>
        </Stack>
        <Stack divider={<Box sx={{ borderBottom: `1px solid ${MC_COLORS.cardBorder}` }} />}>
          {tickets.map((t) => {
            const st = TICKET_STATUS_META[t.status];
            return (
              <Stack
                key={t.id}
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ sm: 'center' }}
                justifyContent="space-between"
                spacing={1.5}
                onClick={() => setSelected(t)}
                sx={{ px: 2.5, py: 1.75, cursor: 'pointer', '&:hover': { bgcolor: '#f8fbf9' } }}
              >
                <Stack direction="row" spacing={1.75} alignItems="center">
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: '10px',
                      bgcolor: MC_COLORS.greenSoft,
                      color: MC_COLORS.greenText,
                      fontWeight: 800,
                      fontSize: 12.5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {t.categoryShort}
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{t.issue}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                      {t.id} · {t.location}
                    </Typography>
                  </Box>
                </Stack>

                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.35,
                      borderRadius: 99,
                      bgcolor: MC_COLORS.greenSoft,
                      color: MC_COLORS.greenText,
                      fontSize: 11.5,
                      fontWeight: 700,
                    }}
                  >
                    {t.category}
                  </Box>
                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.35,
                      borderRadius: 99,
                      minWidth: 96,
                      textAlign: 'center',
                      bgcolor: st.bgColor,
                      color: st.textColor,
                      fontSize: 11.5,
                      fontWeight: 700,
                    }}
                  >
                    {st.label}
                  </Box>
                  <Typography variant="caption" sx={{ fontWeight: 800, minWidth: 74, textAlign: 'right' }}>
                    {t.durationText}
                  </Typography>
                </Stack>
              </Stack>
            );
          })}
        </Stack>
      </Box>

      <TicketDetailModal
        ticket={selected}
        onClose={() => setSelected(null)}
        onUpdated={(updated) => {
          setTickets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
          setSelected(updated);
        }}
      />

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
