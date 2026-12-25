'use client';

import type { RepairTicket } from './mock-data';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import LinearProgress from '@mui/material/LinearProgress';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { Iconify } from 'src/components/iconify';

import { McBrandBadge } from './components/mc-shell';
import { s as mobileStyles } from './mobile/mobile-ui';
import { MC_COLORS, TICKET_STATUS_META } from './theme';
import { useIsMobilePortrait } from './mobile/use-is-mobile';
import { McDonutChart, McTvLineChart } from './components/mc-charts';

// ----------------------------------------------------------------------

const STATUS_PILL_CONFIG: { status?: RepairTicket['status']; label: string; color?: string }[] = [
  { label: 'ทุกใบงาน' },
  { status: 'waiting', label: 'รอช่างรับ', color: '#fbbf24' },
  { status: 'accepted', label: 'รับงาน', color: '#60a5fa' },
  { status: 'repairing', label: 'กำลังซ่อม', color: '#38bdf8' },
  { status: 'waiting_parts', label: 'รออะไหล่', color: '#fb923c' },
  { status: 'waiting_vendor', label: 'รอผู้รับเหมา', color: '#a78bfa' },
  { status: 'done', label: 'ซ่อมเสร็จ', color: '#34d399' },
  { status: 'need_replace', label: 'ต้องเปลี่ยนใหม่', color: '#fb7185' },
  { status: 'waiting_inspect', label: 'รอตรวจรับ', color: '#2dd4bf' },
  { status: 'pending_cancel', label: 'รออนุมัติยกเลิก', color: '#f87171' },
  { status: 'closed', label: 'ปิดงาน', color: '#4ade80' },
  { status: 'cancelled', label: 'ยกเลิกงาน', color: '#94a3b8' },
];

function ticketDateKey(value?: string) {
  if (!value) return null;
  const datePart = value.split(' ')[0];
  const parts = datePart.split('/');
  if (parts.length !== 3) return null;
  const [d, m, y] = parts;
  return Date.UTC(Number(y) - 543, Number(m) - 1, Number(d));
}

const REFRESH_INTERVAL_MS = 15_000;
const SLIDE_INTERVAL_MS = 6_000;

const ONE_LINE_ELLIPSIS_SX = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
} as const;

function TvTicketRow({
  item,
  accentColor,
  footerPrefix,
}: {
  item: RepairTicket;
  accentColor: string;
  footerPrefix: string;
}) {
  const st = TICKET_STATUS_META[item.status];
  return (
    <Box sx={{ py: 1.5, minWidth: 0 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 0.4 }}>
        <Typography sx={{ fontWeight: 800, fontSize: 14, ...ONE_LINE_ELLIPSIS_SX }}>{item.id}</Typography>
        <Box
          sx={{
            px: 1.1,
            py: 0.2,
            borderRadius: 99,
            fontSize: 10.5,
            fontWeight: 700,
            border: `1px solid ${st.dotColor}`,
            color: st.dotColor,
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          {st.label}
        </Box>
      </Stack>
      <Typography
        title={item.issue}
        sx={{ fontSize: 12.5, color: 'rgba(255,255,255,0.85)', mb: 0.75, ...ONE_LINE_ELLIPSIS_SX }}
      >
        {item.issue}
      </Typography>
      <Stack
        direction="row"
        justifyContent="space-between"
        spacing={1}
        sx={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', minWidth: 0 }}
      >
        <Box component="span" title={item.location} sx={{ display: 'block', minWidth: 0, ...ONE_LINE_ELLIPSIS_SX }}>
          {item.location}
        </Box>
        <Box
          component="span"
          title={`ช่าง ${item.technicianName}`}
          sx={{ display: 'block', minWidth: 0, ...ONE_LINE_ELLIPSIS_SX }}
        >
          ช่าง {item.technicianName}
        </Box>
        <Box component="span" sx={{ color: accentColor, fontWeight: 700, flexShrink: 0, whiteSpace: 'nowrap' }}>
          {footerPrefix} {item.durationText}
        </Box>
      </Stack>
    </Box>
  );
}

export function TvRealtimeView({ initialTickets }: { initialTickets: RepairTicket[] }) {
  const router = useRouter();
  const isMobilePortrait = useIsMobilePortrait();
  const tickets = initialTickets;
  const [paused, setPaused] = useState(false);
  const [clock, setClock] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [slide, setSlide] = useState(0);
  const [selectedStatus, setSelectedStatus] = useState<RepairTicket['status'] | null>(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(now.toLocaleTimeString('th-TH', { hour12: false }));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const refresh = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      router.refresh();
      setLastUpdated(new Date());
    };
    setLastUpdated(new Date());
    const timer = setInterval(refresh, REFRESH_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [router]);

  const overdueList = tickets.filter((t) => t.durationHours > 48 && t.status !== 'closed' && t.status !== 'cancelled');
  const closedList = tickets.filter((t) => t.status === 'closed');
  const waitingList = tickets.filter((t) => t.status === 'waiting' || t.status === 'accepted');
  const openList = tickets.filter((t) => t.status !== 'closed' && t.status !== 'cancelled');
  const cancelledList = tickets.filter((t) => t.status === 'cancelled');
  const TV_STATUS_PILLS = STATUS_PILL_CONFIG.map((cfg) => ({
    label: cfg.label,
    status: cfg.status,
    count: cfg.status ? tickets.filter((t) => t.status === cfg.status).length : tickets.length,
    active: selectedStatus === (cfg.status ?? null),
    color: cfg.color,
  }));

  const now = new Date();
  const todayDisplay = new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    day: 'numeric',
    month: 'short',
  }).format(now);
  const todayFullDisplay = new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const monthYearDisplay = new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const todayBE = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
    .format(now)
    .split('/');
  const todayKey = `${todayBE[0]}/${todayBE[1]}/${Number(todayBE[2]) + 543}`;
  const enteredToday = tickets.filter((t) => t.createdAt.startsWith(todayKey)).length;
  const closedToday = tickets.filter((t) => t.closedAt?.startsWith(todayKey)).length;
  const closedWithinDay = closedList.filter((t) => t.durationHours <= 24).length;
  const closedWithinDayPct = closedList.length ? Math.round((closedWithinDay / closedList.length) * 100) : 0;
  const closedPct = tickets.length ? Math.round((closedList.length / tickets.length) * 100) : 0;
  const overduePct = openList.length ? Math.round((overdueList.length / openList.length) * 100) : 0;

  const sectionStats = useMemo(() => {
    const map = new Map<string, { total: number; closed: number }>();
    tickets.forEach((t) => {
      const cur = map.get(t.section) ?? { total: 0, closed: 0 };
      cur.total += 1;
      if (t.status === 'closed') cur.closed += 1;
      map.set(t.section, cur);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 2)
      .map(([name, stat]) => ({
        name: name === '-' ? 'ไม่ระบุส่วนงาน' : name,
        total: stat.total,
        closed: stat.closed,
        open: stat.total - stat.closed,
        pct: stat.total ? Math.round((stat.closed / stat.total) * 100) : 0,
      }));
  }, [tickets]);

  const last7Days = useMemo(() => {
    const base = new Date();
    base.setUTCHours(0, 0, 0, 0);
    const dayKeys = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setUTCDate(base.getUTCDate() - (6 - i));
      return d.getTime();
    });
    const labels = dayKeys.map((ts) =>
      new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' }).format(new Date(ts))
    );
    const seriesA = dayKeys.map((day) => tickets.filter((t) => ticketDateKey(t.createdAt) === day).length);
    const seriesB = dayKeys.map((day) => tickets.filter((t) => ticketDateKey(t.closedAt) === day).length);
    return { labels, seriesA, seriesB };
  }, [tickets]);

  const wallColumns = [
    { title: 'งานค้าง', sub: 'งานเปิดที่แจ้งมาเกิน 2 วัน', count: overdueList.length, color: MC_COLORS.tvRed, items: overdueList, footerPrefix: 'ค้าง' },
    { title: 'ซ่อมแล้ว', sub: 'ซ่อมเสร็จ รอตรวจรับ หรือปิดงาน', count: closedList.length, color: MC_COLORS.tvGreen, items: closedList, footerPrefix: 'ปิดแล้ว' },
    { title: 'รอซ่อม', sub: 'รอช่างรับ หรือรับงานแล้วรอเริ่ม', count: waitingList.length, color: MC_COLORS.tvYellow, items: waitingList, footerPrefix: 'แจ้ง' },
  ];

  const selectedConfig = STATUS_PILL_CONFIG.find((cfg) => (cfg.status ?? null) === selectedStatus);
  const filteredTickets = selectedStatus ? tickets.filter((t) => t.status === selectedStatus) : [];
  const filteredPageCount = Math.max(1, Math.ceil(filteredTickets.length / 3));
  const filteredPage = slide % filteredPageCount;
  const visibleFilteredTickets = filteredTickets.slice(filteredPage * 3, filteredPage * 3 + 3);
  const selectedFooterPrefix = selectedStatus === 'closed' ? 'ปิดแล้ว' : selectedStatus === 'cancelled' ? 'ยกเลิก' : 'แจ้ง';
  const hasMorePages = selectedStatus
    ? filteredPageCount > 1
    : wallColumns.some((col) => Math.ceil(col.items.length / 3) > 1);

  const handleSelectStatus = (status: RepairTicket['status'] | null) => {
    setSelectedStatus(status);
    setSlide(0);
  };

  useEffect(() => {
    if (paused || !hasMorePages) return undefined;
    const timer = setInterval(() => setSlide((s) => s + 1), SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused, hasMorePages]);

  if (isMobilePortrait) {
    return (
      <Box
        sx={{
          bgcolor: MC_COLORS.tvBg,
          minHeight: 'calc(100vh - 56px)',
          color: '#ffffff',
          p: 2,
        }}
      >
        <div className={mobileStyles.root}>
          <div className={mobileStyles.tvRotateHint}>
            <div className={mobileStyles.tvRotateIcon}>
              <Iconify icon="solar:restart-bold" width={34} />
            </div>
            <b>โหมด TV ออกแบบสำหรับจอแนวนอน</b>
            <span>หมุนโทรศัพท์เป็นแนวนอนเพื่อดูสถานะงานเต็มจอ</span>
            <small>หรือเปิดหน้านี้บนจอ TV / คอมพิวเตอร์</small>
          </div>
        </div>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        bgcolor: MC_COLORS.tvBg,
        minHeight: 'calc(100vh - 64px)',
        color: '#ffffff',
        p: { xs: 2, md: 2.5 },
      }}
    >
      {/* Top TV Header */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ md: 'center' }}
        justifyContent="space-between"
        spacing={1.5}
        sx={{ pb: 1.5, borderBottom: `2px solid ${MC_COLORS.yellowPrimary}`, mb: 2 }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <McBrandBadge compact />
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            ภาพรวม เทคนิค Support DC
          </Typography>
          <Box sx={{ fontSize: 12, fontWeight: 700, color: '#4ade80' }}>● สด</Box>
        </Stack>

        <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
          <Box sx={{ textAlign: 'right' }}>
            <Typography sx={{ fontSize: 28, fontWeight: 800, color: MC_COLORS.yellowPrimary, lineHeight: 1 }}>
              {clock}
            </Typography>
            <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>
              {todayFullDisplay}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              onClick={() => setPaused((p) => !p)}
              sx={{
                bgcolor: 'rgba(255,255,255,0.08)',
                color: '#ffffff',
                border: `1px solid ${MC_COLORS.tvBorder}`,
                borderRadius: '10px',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {paused ? 'เริ่มเลื่อน' : 'หยุดเลื่อน'}
            </Button>
            <Button
              size="small"
              onClick={() => {
                if (typeof document !== 'undefined') {
                  if (!document.fullscreenElement) {
                    document.documentElement.requestFullscreen?.().catch(() => {});
                  } else {
                    document.exitFullscreen?.().catch(() => {});
                  }
                }
              }}
              sx={{
                bgcolor: 'rgba(255,255,255,0.08)',
                color: '#ffffff',
                border: `1px solid ${MC_COLORS.tvBorder}`,
                borderRadius: '10px',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              เต็มหน้าจอ
            </Button>
            <Button
              component={RouterLink}
              href={paths.dashboard.maintenanceControl.overview}
              size="small"
              sx={{
                bgcolor: 'rgba(255,255,255,0.12)',
                color: '#ffffff',
                border: `1px solid ${MC_COLORS.tvBorder}`,
                borderRadius: '10px',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              กลับหน้าทำงาน
            </Button>
          </Stack>
        </Stack>
      </Stack>

      {/* Top Row KPI + Charts */}
      <Grid container spacing={1.5} sx={{ mb: 1.75 }}>
        <Grid size={{ xs: 6, md: 1.3 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: '#261417', border: '1px solid #6b252d', height: '100%' }}>
            <Typography sx={{ fontSize: 11.5, color: MC_COLORS.tvRed, fontWeight: 700 }}>เกิน 2 วัน</Typography>
            <Typography sx={{ fontSize: 34, fontWeight: 800, color: MC_COLORS.tvRed, my: 0.5 }}>{overdueList.length}</Typography>
            <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>{overduePct}% ของงานเปิด</Typography>
          </Box>
        </Grid>

        <Grid size={{ xs: 6, md: 1.3 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Typography sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.75)', fontWeight: 700 }}>งานเปิดอยู่</Typography>
            <Typography sx={{ fontSize: 34, fontWeight: 800, color: MC_COLORS.tvBlue, my: 0.5 }}>{openList.length}</Typography>
            <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>ทุกงานที่ยังไม่ปิด</Typography>
          </Box>
        </Grid>

        <Grid size={{ xs: 6, md: 1.4 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Typography sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.75)', fontWeight: 700 }}>เข้า / ปิดวันนี้</Typography>
            <Typography sx={{ fontSize: 30, fontWeight: 800, my: 0.5 }}>
              <Box component="span" sx={{ color: MC_COLORS.tvBlue }}>{enteredToday}</Box>
              <Box component="span" sx={{ color: 'rgba(255,255,255,0.3)', mx: 0.5 }}>/</Box>
              <Box component="span" sx={{ color: MC_COLORS.tvGreen }}>{closedToday}</Box>
            </Typography>
            <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>{todayDisplay}</Typography>
          </Box>
        </Grid>

        <Grid size={{ xs: 6, md: 1.4 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Typography sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.75)', fontWeight: 700 }}>ปิดใน 24 ชม.</Typography>
            <Typography sx={{ fontSize: 32, fontWeight: 800, color: MC_COLORS.tvGreen, my: 0.5 }}>{closedWithinDayPct}%</Typography>
            <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>{closedWithinDay}/{closedList.length} งานปิด</Typography>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 2.8 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
              <Typography sx={{ fontSize: 11.5, fontWeight: 700 }}>งานเข้าและปิด · 7 วัน</Typography>
              <Stack direction="row" spacing={1}>
                <Typography sx={{ fontSize: 9.5, color: MC_COLORS.tvBlue }}>— แจ้งเข้า</Typography>
                <Typography sx={{ fontSize: 9.5, color: MC_COLORS.tvGreen }}>— ปิดงาน</Typography>
              </Stack>
            </Stack>
            <McTvLineChart
              labels={last7Days.labels}
              seriesA={last7Days.seriesA}
              seriesB={last7Days.seriesB}
            />
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 2 }} sx={{ minWidth: 0 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%', minWidth: 0 }}>
            <Stack direction="row" justifyContent="space-between" sx={{ mb: 1.25 }}>
              <Typography sx={{ fontSize: 11.5, fontWeight: 700 }}>ประสิทธิภาพการปิดงาน</Typography>
              <Typography sx={{ fontSize: 10, color: 'rgba(255,255,255,0.55)' }}>{monthYearDisplay}</Typography>
            </Stack>
            <Stack spacing={1.75}>
              {sectionStats.map((s) => (
                <Box key={s.name}>
                  <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ mb: 0.4, minWidth: 0 }}>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography title={s.name} sx={{ fontSize: 12, fontWeight: 700, ...ONE_LINE_ELLIPSIS_SX }}>
                        {s.name}
                      </Typography>
                      <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.5)' }}>ปิด {s.closed}/{s.total} · เปิด {s.open}</Typography>
                    </Box>
                    <Typography sx={{ fontSize: 18, fontWeight: 800, color: MC_COLORS.tvGreen, flexShrink: 0 }}>
                      {s.pct}%
                    </Typography>
                  </Stack>
                  <LinearProgress variant="determinate" value={s.pct} sx={{ height: 6, borderRadius: 99, bgcolor: 'rgba(255,255,255,0.1)', '& .MuiLinearProgress-bar': { bgcolor: MC_COLORS.tvGreen } }} />
                </Box>
              ))}
            </Stack>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 1.8 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
              <Typography sx={{ fontSize: 11.5, fontWeight: 700 }}>สัดส่วนใบงาน</Typography>
              <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.55)' }}>{tickets.length} ใบงาน</Typography>
            </Stack>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <McDonutChart
                size={84}
                thickness={12}
                centerLabel={`${closedPct}%`}
                centerSublabel="ปิดงาน"
                segments={[
                  { value: closedList.length, color: MC_COLORS.tvGreen },
                  { value: openList.length, color: MC_COLORS.tvBlue },
                  { value: cancelledList.length, color: '#64748b' },
                ]}
              />
              <Stack spacing={0.5} sx={{ fontSize: 10 }}>
                <Typography sx={{ fontSize: 10, color: MC_COLORS.tvGreen }}>● ปิดงาน {closedList.length}</Typography>
                <Typography sx={{ fontSize: 10, color: MC_COLORS.tvBlue }}>● งานเปิด {openList.length}</Typography>
                <Typography sx={{ fontSize: 10, color: '#94a3b8' }}>● ยกเลิก {cancelledList.length}</Typography>
              </Stack>
            </Stack>
          </Box>
        </Grid>
      </Grid>

      {/* Status Pill Strip */}
      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1.75 }}>
        {TV_STATUS_PILLS.map((pill) => (
          <Box
            key={pill.label}
            component="button"
            type="button"
            aria-pressed={pill.active}
            onClick={() => handleSelectStatus(pill.status ?? null)}
            sx={{
              px: 1.5,
              py: 0.5,
              borderRadius: 99,
              fontSize: 11.5,
              fontWeight: 700,
              fontFamily: 'inherit',
              lineHeight: 'inherit',
              appearance: 'none',
              cursor: 'pointer',
              bgcolor: pill.active ? MC_COLORS.yellowPrimary : '#16231d',
              color: pill.active ? MC_COLORS.greenDark : '#e2e8f0',
              border: `1px solid ${pill.active ? MC_COLORS.yellowPrimary : MC_COLORS.tvBorder}`,
              transition: 'background-color 120ms ease, border-color 120ms ease',
              '&:hover': {
                bgcolor: pill.active ? MC_COLORS.yellowHover : '#1c2d25',
                borderColor: pill.active ? MC_COLORS.yellowHover : 'rgba(255,255,255,0.24)',
              },
              '&:focus-visible': {
                outline: `2px solid ${MC_COLORS.tvBlue}`,
                outlineOffset: 1,
              },
            }}
          >
            {!pill.active && (
              <Box component="span" sx={{ color: pill.color, mr: 0.6 }}>●</Box>
            )}
            {pill.label}{' '}
            <Box component="span" sx={{ color: pill.active ? MC_COLORS.greenDark : MC_COLORS.yellowPrimary }}>
              {pill.count}
            </Box>
          </Box>
        ))}
      </Stack>

      {/* Bottom Wallboard List (filtered card or 3 columns) */}
      {selectedStatus ? (
        <Box
          sx={{
            borderRadius: '16px',
            bgcolor: MC_COLORS.tvCard,
            border: `1px solid ${MC_COLORS.tvBorder}`,
            borderTop: `3px solid ${selectedConfig?.color ?? MC_COLORS.tvYellow}`,
            p: 2,
            minWidth: 0,
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1.5 }}>
            <Box>
              <Typography
                variant="h6"
                sx={{ fontWeight: 800, color: selectedConfig?.color ?? MC_COLORS.tvYellow }}
              >
                {selectedConfig?.label}
              </Typography>
              <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>
                ใบงานสถานะ{selectedConfig?.label}
              </Typography>
            </Box>
            <Typography
              variant="h4"
              sx={{ fontWeight: 800, color: selectedConfig?.color ?? MC_COLORS.tvYellow }}
            >
              {filteredTickets.length}
            </Typography>
          </Stack>

          {visibleFilteredTickets.length > 0 ? (
            <Stack divider={<Box sx={{ borderBottom: `1px solid ${MC_COLORS.tvBorder}` }} />}>
              {visibleFilteredTickets.map((item) => (
                <TvTicketRow
                  key={item.id}
                  item={item}
                  accentColor={selectedConfig?.color ?? MC_COLORS.tvYellow}
                  footerPrefix={selectedFooterPrefix}
                />
              ))}
            </Stack>
          ) : (
            <Typography sx={{ py: 4, textAlign: 'center', fontSize: 13, color: 'rgba(255,255,255,0.45)' }}>
              ไม่มีรายการในสถานะนี้
            </Typography>
          )}

          <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.45)', mt: 1.25 }}>
            {paused ? 'หยุดเลื่อนชั่วคราว' : 'เลื่อนอัตโนมัติ'} · หน้า {filteredPage + 1}/{filteredPageCount} จาก{' '}
            {filteredTickets.length} รายการ
          </Typography>
        </Box>
      ) : (
        <Grid container spacing={1.75}>
          {wallColumns.map((col) => {
            const pageCount = Math.max(1, Math.ceil(col.items.length / 3));
            const page = slide % pageCount;
            const visibleItems = col.items.slice(page * 3, page * 3 + 3);
            return (
              <Grid key={col.title} size={{ xs: 12, lg: 4 }} sx={{ minWidth: 0 }}>
                <Box
                  sx={{
                    borderRadius: '16px',
                    bgcolor: MC_COLORS.tvCard,
                    border: `1px solid ${MC_COLORS.tvBorder}`,
                    borderTop: `3px solid ${col.color}`,
                    p: 2,
                    height: '100%',
                    minWidth: 0,
                  }}
                >
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1.5 }}>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 800, color: col.color }}>{col.title}</Typography>
                      <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>{col.sub}</Typography>
                    </Box>
                    <Typography variant="h4" sx={{ fontWeight: 800, color: col.color }}>{col.count}</Typography>
                  </Stack>

                  <Stack divider={<Box sx={{ borderBottom: `1px solid ${MC_COLORS.tvBorder}` }} />}>
                    {visibleItems.map((item) => (
                      <TvTicketRow
                        key={item.id}
                        item={item}
                        accentColor={col.color}
                        footerPrefix={col.footerPrefix}
                      />
                    ))}
                  </Stack>

                  <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.45)', mt: 1.25 }}>
                    {paused ? 'หยุดเลื่อนชั่วคราว' : 'เลื่อนอัตโนมัติ'} · หน้า {page + 1}/{pageCount} จาก {col.count} รายการ
                  </Typography>
                </Box>
              </Grid>
            );
          })}
        </Grid>
      )}

      <Stack direction="row" justifyContent="space-between" sx={{ mt: 1.5, fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>
        <span>
          อัปเดตล่าสุด {lastUpdated ? lastUpdated.toLocaleTimeString('th-TH', { hour12: false }) : '--:--:--'} น.
        </span>
        <span>อัปเดตทุก 15 วินาที</span>
      </Stack>
    </Box>
  );
}
