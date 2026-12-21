'use client';

import type { RepairTicket } from './mock-data';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';

import { Iconify } from 'src/components/iconify';

import { McPageShell } from './components/mc-shell';
import { McDonutChart } from './components/mc-charts';
import { McTicketTable } from './components/ticket-table';
import { TicketDetailModal } from './components/ticket-detail-modal';
import { mcCardSx, MC_COLORS, type TicketStatus, TICKET_STATUS_META } from './theme';

// ----------------------------------------------------------------------

const STATUS_ROW_GRID = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) 56px 64px 16px',
  columnGap: 1.5,
  alignItems: 'center',
};

export function OverviewView({
  initialTickets,
  lowStockCount = 0,
  dbConnected = true,
}: {
  initialTickets: RepairTicket[];
  lowStockCount?: number;
  dbConnected?: boolean;
}) {
  const router = useRouter();
  const [tickets, setTickets] = useState<RepairTicket[]>(initialTickets);
  const [statusChip, setStatusChip] = useState<'all' | TicketStatus>('all');
  const [showAllPending, setShowAllPending] = useState(false);
  const [selected, setSelected] = useState<RepairTicket | null>(null);
  const [isDbConnected, setIsDbConnected] = useState(dbConnected);

  useEffect(() => {
    setIsDbConnected(dbConnected);
  }, [dbConnected]);

  useEffect(() => {
    let active = true;

    const checkDbStatus = async () => {
      try {
        const res = await fetch('/api/maintenance-control/db-status', { cache: 'no-store' });
        if (!res.ok) throw new Error('Database status check failed');
        const data: { connected?: boolean } = await res.json();
        if (active) setIsDbConnected(data.connected === true);
      } catch {
        if (active) setIsDbConnected(false);
      }
    };

    checkDbStatus();
    const timer = setInterval(checkDbStatus, 30000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleTicketUpdated = (updated: RepairTicket) => {
    setTickets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setSelected(updated);
  };

  const handleStatusClick = (status: TicketStatus) => {
    router.push(`${paths.dashboard.maintenanceControl.root}?status=${encodeURIComponent(status)}`);
  };

  const OVERVIEW_COUNTS = {
    total: tickets.length,
    waiting: tickets.filter((t) => t.status === 'waiting').length,
    accepted: tickets.filter((t) => t.status === 'accepted' || t.status === 'repairing').length,
    waitingParts: tickets.filter((t) => t.status === 'waiting_parts').length,
    closed: tickets.filter((t) => t.status === 'closed').length,
    cancelled: tickets.filter((t) => t.status === 'cancelled').length,
  };
  const pct = (n: number) =>
    OVERVIEW_COUNTS.total ? `${((n / OVERVIEW_COUNTS.total) * 100).toFixed(1)}%` : '0.0%';

  const filteredTickets = useMemo(
    () => (statusChip === 'all' ? tickets : tickets.filter((t) => t.status === statusChip)),
    [statusChip, tickets]
  );

  const pendingTickets = tickets
    .filter((t) => t.status !== 'closed' && t.status !== 'cancelled')
    .sort(
      (a, b) =>
        Number(Boolean(b.critical)) - Number(Boolean(a.critical)) ||
        b.durationHours - a.durationHours
    );
  const visiblePendingTickets = showAllPending ? pendingTickets : pendingTickets.slice(0, 5);
  const closedPct = OVERVIEW_COUNTS.total
    ? ((OVERVIEW_COUNTS.closed / OVERVIEW_COUNTS.total) * 100).toFixed(1)
    : '0.0';
  const nextTicket =
    pendingTickets[0] ?? tickets.find((t) => t.status === 'waiting_parts') ?? tickets[0];
  const closedTickets = tickets.filter((t) => t.status === 'closed');
  const avgClosedHours = closedTickets.length
    ? closedTickets.reduce((sum, t) => sum + t.durationHours, 0) / closedTickets.length
    : 0;
  const slaPct = closedTickets.length
    ? Math.round(
        (closedTickets.filter((t) => t.durationHours <= 24).length / closedTickets.length) * 100
      )
    : 0;
  const overSlaCount = tickets.filter(
    (t) => t.status !== 'closed' && t.status !== 'cancelled' && t.durationHours > 48
  ).length;

  return (
    <McPageShell title="ภาพรวมงานซ่อม" subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time">
      {/* Hero Banner Card matching 04.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden', mb: 3 }}>
        <Box
          sx={{
            background: `linear-gradient(120deg, ${MC_COLORS.greenDark} 0%, ${MC_COLORS.greenMid} 100%)`,
            p: { xs: 2.5, md: 3.5 },
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'flex-start', sm: 'center' },
            justifyContent: 'space-between',
            gap: 2.5,
          }}
        >
          <Box>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>
              Global House · เทคนิค Support DC (ข้อมูลจากฐานข้อมูล)
            </Typography>
            <Typography variant="h4" sx={{ color: '#ffffff', fontWeight: 800, mt: 0.5 }}>
              สรุปสถานะใบงาน
            </Typography>
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                mt: 1.75,
                px: 2,
                py: 0.75,
                borderRadius: 99,
                bgcolor: 'rgba(255,255,255,0.14)',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#ffffff',
              }}
            >
              <Typography variant="body2" sx={{ opacity: 0.9 }}>
                ใบงานทั้งหมด
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                {OVERVIEW_COUNTS.total}
              </Typography>
              <Iconify icon="eva:arrow-ios-forward-fill" width={16} />
            </Box>
          </Box>

          <McDonutChart
            size={146}
            thickness={18}
            centerLabel={`${closedPct}%`}
            centerSublabel="ปิดงานแล้ว"
            segments={[
              { value: OVERVIEW_COUNTS.closed, color: '#4ade80', label: 'ปิดงาน' },
              { value: OVERVIEW_COUNTS.accepted, color: '#60a5fa', label: 'รับงาน' },
              { value: OVERVIEW_COUNTS.waitingParts, color: '#fb923c', label: 'รออะไหล่' },
              { value: OVERVIEW_COUNTS.waiting, color: '#fbbf24', label: 'รอช่างรับ' },
              { value: OVERVIEW_COUNTS.cancelled, color: '#94a3b8', label: 'ยกเลิกงาน' },
            ]}
          />
        </Box>

        <Stack
          direction="row"
          divider={<Divider orientation="vertical" flexItem />}
          sx={{ px: 3, py: 2.25 }}
        >
          <Box sx={{ flex: 1, pr: 2 }}>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
              รอช่างรับ
            </Typography>
            <Typography variant="h3" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
              {OVERVIEW_COUNTS.waiting}
            </Typography>
          </Box>
          <Box sx={{ flex: 1, px: 2 }}>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
              กำลังดำเนินการ
            </Typography>
            <Typography variant="h3" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
              {OVERVIEW_COUNTS.accepted + OVERVIEW_COUNTS.waitingParts}
            </Typography>
          </Box>
          <Box sx={{ flex: 1, pl: 2 }}>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
              ปิดงานแล้ว
            </Typography>
            <Typography variant="h3" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
              {OVERVIEW_COUNTS.closed}
            </Typography>
          </Box>
        </Stack>

        <Divider />

        <Box sx={{ px: 3, py: 1.5 }}>
          <Box
            sx={{
              ...STATUS_ROW_GRID,
              py: 1,
              color: MC_COLORS.textMuted,
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            <Box component="span">สถานะงาน</Box>
            <Box component="span" sx={{ textAlign: 'right' }}>
              ใบงาน
            </Box>
            <Box component="span" sx={{ textAlign: 'right' }}>
              สัดส่วน
            </Box>
            <Box component="span" aria-hidden />
          </Box>
          {[
            {
              status: 'waiting' as TicketStatus,
              count: OVERVIEW_COUNTS.waiting,
              pct: pct(OVERVIEW_COUNTS.waiting),
            },
            {
              status: 'accepted' as TicketStatus,
              count: OVERVIEW_COUNTS.accepted,
              pct: pct(OVERVIEW_COUNTS.accepted),
            },
            {
              status: 'waiting_parts' as TicketStatus,
              count: OVERVIEW_COUNTS.waitingParts,
              pct: pct(OVERVIEW_COUNTS.waitingParts),
            },
            {
              status: 'closed' as TicketStatus,
              count: OVERVIEW_COUNTS.closed,
              pct: pct(OVERVIEW_COUNTS.closed),
            },
            {
              status: 'cancelled' as TicketStatus,
              count: OVERVIEW_COUNTS.cancelled,
              pct: pct(OVERVIEW_COUNTS.cancelled),
            },
          ].map((row) => (
            <Box
              key={row.status}
              onClick={() => handleStatusClick(row.status)}
              sx={{
                ...STATUS_ROW_GRID,
                py: 1.4,
                cursor: 'pointer',
                borderTop: `1px solid ${MC_COLORS.cardBorder}`,
                '&:hover': { bgcolor: '#f8fbf9' },
              }}
            >
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    bgcolor: TICKET_STATUS_META[row.status].dotColor,
                    flexShrink: 0,
                  }}
                />
                <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                  {TICKET_STATUS_META[row.status].label}
                </Typography>
              </Stack>
              <Typography variant="body2" sx={{ fontWeight: 800, textAlign: 'right' }}>
                {row.count}
              </Typography>
              <Typography
                variant="caption"
                sx={{ color: MC_COLORS.textSecondary, textAlign: 'right' }}
              >
                {row.pct}
              </Typography>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Iconify
                  icon="eva:arrow-ios-forward-fill"
                  width={16}
                  sx={{ color: MC_COLORS.textMuted }}
                />
              </Box>
            </Box>
          ))}
        </Box>
      </Box>

      {/* Smart Operations Decision Center matching 05.png */}
      <Box
        sx={{
          borderRadius: '20px',
          p: { xs: 2.5, md: 3.5 },
          mb: 3,
          background: `linear-gradient(135deg, ${MC_COLORS.greenDark} 0%, #0d4b2d 65%, #165e3a 100%)`,
          color: '#ffffff',
          boxShadow: '0 10px 28px rgba(6, 61, 34, 0.2)',
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          spacing={1.5}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography
              sx={{
                fontSize: 11,
                fontWeight: 700,
                color: MC_COLORS.yellowPrimary,
                letterSpacing: '0.08em',
              }}
            >
              SMART OPERATIONS · RULE-BASED PRIORITY
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.25 }}>
              ศูนย์ช่วยตัดสินใจงานซ่อม
            </Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)', mt: 0.5 }}>
              วิเคราะห์ SLA ความเร่งด่วน สถานะงาน และสต๊อก เพื่อแนะนำสิ่งที่ควรทำถัดไป
            </Typography>
          </Box>
          <Box
            role="status"
            aria-live="polite"
            sx={{
              alignSelf: 'flex-start',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.75,
              px: 1.75,
              py: 0.75,
              borderRadius: 99,
              bgcolor: isDbConnected ? 'rgba(255,255,255,0.1)' : 'rgba(239,68,68,0.22)',
              border: `1px solid ${
                isDbConnected ? 'rgba(255,255,255,0.18)' : 'rgba(248,113,113,0.65)'
              }`,
              color: isDbConnected ? '#ffffff' : '#fecaca',
              fontSize: 12,
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            <Box
              component="span"
              aria-hidden
              sx={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                bgcolor: isDbConnected ? '#4ade80' : '#f87171',
                boxShadow: `0 0 0 3px ${
                  isDbConnected ? 'rgba(74,222,128,0.18)' : 'rgba(248,113,113,0.2)'
                }`,
                flexShrink: 0,
              }}
            />
            {!isDbConnected && (
              <Iconify icon="solar:danger-triangle-bold" width={15} sx={{ color: '#f87171' }} />
            )}
            <Box component="span">
              {isDbConnected ? 'ข้อมูลเชื่อมต่อปกติ' : 'ข้อมูลไม่เชื่อมต่อ'}
            </Box>
          </Box>
        </Stack>

        {/* Next best action */}
        <Box
          sx={{
            p: 2,
            mb: 2.5,
            borderRadius: '14px',
            bgcolor: 'rgba(247, 190, 22, 0.14)',
            border: '1px solid rgba(247, 190, 22, 0.38)',
            display: 'flex',
            alignItems: 'center',
            gap: 1.75,
          }}
        >
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: '10px',
              bgcolor: MC_COLORS.yellowPrimary,
              color: MC_COLORS.greenDark,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Iconify icon="eva:star-fill" width={20} />
          </Box>
          <Box>
            <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.yellowPrimary }}>
              NEXT BEST ACTION
            </Typography>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#ffffff' }}>
              {nextTicket
                ? `${nextTicket.id} ควรดำเนินการก่อน: ${nextTicket.issue}`
                : 'ไม่มีใบงานที่ต้องดำเนินการ'}
            </Typography>
          </Box>
        </Box>

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, lg: 5 }}>
            <Grid container spacing={1.5}>
              {[
                {
                  label: 'งานวิกฤต',
                  value: tickets.filter((t) => t.critical).length,
                  sub: 'เกิน SLA หรือเร่งด่วน',
                  color: '#ffffff',
                },
                {
                  label: 'รอรับงาน',
                  value: OVERVIEW_COUNTS.waiting,
                  sub: 'ต้องมอบหมายช่าง',
                  color: '#fb923c',
                },
                {
                  label: 'รออะไหล่',
                  value: OVERVIEW_COUNTS.waitingParts,
                  sub: 'ต้องติดตามสต๊อก',
                  color: '#ffffff',
                },
                {
                  label: 'สต๊อกต่ำ/หมด',
                  value: lowStockCount,
                  sub: 'ถึงจุดสั่งซื้อ',
                  color: '#fde047',
                },
              ].map((card) => (
                <Grid key={card.label} size={{ xs: 6 }}>
                  <Box
                    sx={{
                      p: 2,
                      borderRadius: '14px',
                      bgcolor: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.14)',
                    }}
                  >
                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                      {card.label}
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 800, color: card.color, my: 0.5 }}>
                      {card.value}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.65)' }}>
                      {card.sub}
                    </Typography>
                  </Box>
                </Grid>
              ))}
              <Grid size={{ xs: 12 }}>
                <Box
                  sx={{
                    p: 2,
                    borderRadius: '14px',
                    bgcolor: 'rgba(0,0,0,0.22)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Stack direction="row" spacing={1.25} alignItems="center">
                    <Iconify
                      icon="solar:danger-triangle-bold"
                      width={22}
                      sx={{ color: MC_COLORS.yellowPrimary }}
                    />
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      คุณภาพข้อมูล
                    </Typography>
                  </Stack>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                    ข้อมูลจริงจากฐานข้อมูล
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </Grid>

          <Grid size={{ xs: 12, lg: 7 }}>
            <Box
              sx={{
                p: 2.5,
                borderRadius: '16px',
                bgcolor: 'rgba(0,0,0,0.2)',
                border: '1px solid rgba(255,255,255,0.12)',
                height: '100%',
              }}
            >
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ mb: 1.5 }}
              >
                <Box>
                  <Typography
                    sx={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#86efac',
                      letterSpacing: '0.06em',
                    }}
                  >
                    LIVE PRIORITY
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    ลำดับงานที่ควรดำเนินการ
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                  {pendingTickets.length} งานคงค้าง
                </Typography>
              </Stack>

              <Stack
                spacing={1.25}
                sx={
                  showAllPending
                    ? {
                        maxHeight: 460,
                        overflowY: 'auto',
                        pr: 1,
                        scrollbarWidth: 'thin',
                        scrollbarColor: 'rgba(255,255,255,0.35) rgba(255,255,255,0.08)',
                      }
                    : undefined
                }
              >
                {visiblePendingTickets.map((t, index) => {
                  const severity = t.critical ? 'วิกฤต' : (t.urgency ?? 'ปกติ');
                  const severityColor =
                    severity === 'วิกฤต'
                      ? '#b91c1c'
                      : severity === 'เร่งด่วน'
                        ? '#c2410c'
                        : 'rgba(255,255,255,0.16)';

                  return (
                    <Stack
                      key={t.id}
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      spacing={1.5}
                      onClick={() => setSelected(t)}
                      sx={{
                        p: 1.5,
                        borderRadius: '12px',
                        cursor: 'pointer',
                        flexShrink: 0,
                        bgcolor: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.08)',
                        '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' },
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={1.5}
                        alignItems="center"
                        sx={{ minWidth: 0 }}
                      >
                        <Box
                          sx={{
                            width: 26,
                            height: 26,
                            borderRadius: '8px',
                            bgcolor: 'rgba(255,255,255,0.14)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 12,
                            fontWeight: 800,
                            flexShrink: 0,
                          }}
                        >
                          {index + 1}
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            variant="body2"
                            noWrap
                            sx={{ fontWeight: 700, color: '#ffffff' }}
                          >
                            {t.id} · {t.issue}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.68)' }}>
                            ตรวจสอบสต๊อกหรือมอบหมายช่างผู้รับผิดชอบ
                          </Typography>
                        </Box>
                      </Stack>

                      <Box
                        sx={{
                          px: 1.25,
                          py: 0.5,
                          borderRadius: '8px',
                          bgcolor: severityColor,
                          color: '#ffffff',
                          textAlign: 'center',
                          minWidth: 72,
                          flexShrink: 0,
                        }}
                      >
                        <Typography sx={{ fontSize: 10.5, fontWeight: 800, lineHeight: 1.1 }}>
                          {severity}
                        </Typography>
                        <Typography sx={{ fontSize: 10, opacity: 0.9 }}>
                          {t.durationHours} ชม.
                        </Typography>
                      </Box>
                    </Stack>
                  );
                })}
              </Stack>

              {pendingTickets.length > 5 && (
                <Button
                  variant="contained"
                  onClick={() => setShowAllPending((prev) => !prev)}
                  sx={{
                    mt: 2,
                    bgcolor: '#ffffff',
                    color: MC_COLORS.greenDark,
                    fontWeight: 700,
                    borderRadius: '10px',
                    '&:hover': { bgcolor: '#edf6f0' },
                  }}
                >
                  {showAllPending ? 'กลับไปแสดง 5 งานแรก' : 'แสดงงานคงค้างทั้งหมด'}
                </Button>
              )}
            </Box>
          </Grid>
        </Grid>
      </Box>

      {/* All tickets table matching 06.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden', mb: 3 }}>
        <Box sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            ใบแจ้งซ่อมทั้งหมด
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            แสดง {filteredTickets.length} จาก {OVERVIEW_COUNTS.total} รายการ
          </Typography>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>
            {[
              {
                key: 'all',
                label: 'ทั้งหมด',
                count: tickets.length,
                bg: '#eef2f0',
                color: MC_COLORS.textPrimary,
              },
              {
                key: 'waiting',
                label: 'รอช่างรับ',
                count: OVERVIEW_COUNTS.waiting,
                bg: '#fef3c7',
                color: '#92400e',
              },
              {
                key: 'accepted',
                label: 'รับงาน',
                count: OVERVIEW_COUNTS.accepted,
                bg: '#dbeafe',
                color: '#1d4ed8',
              },
              {
                key: 'waiting_parts',
                label: 'รออะไหล่',
                count: OVERVIEW_COUNTS.waitingParts,
                bg: '#ffedd5',
                color: '#c2410c',
              },
              {
                key: 'closed',
                label: 'ปิดงาน',
                count: OVERVIEW_COUNTS.closed,
                bg: '#dcfce7',
                color: '#15803d',
              },
              {
                key: 'cancelled',
                label: 'ยกเลิกงาน',
                count: OVERVIEW_COUNTS.cancelled,
                bg: '#f1f5f9',
                color: '#475569',
              },
            ].map((chip) => {
              const active = statusChip === chip.key;
              return (
                <Button
                  key={chip.key}
                  size="small"
                  onClick={() => setStatusChip(chip.key as 'all' | TicketStatus)}
                  sx={{
                    borderRadius: 99,
                    px: 1.75,
                    py: 0.5,
                    bgcolor: chip.bg,
                    color: chip.color,
                    fontWeight: 700,
                    border: active ? `1.5px solid ${MC_COLORS.greenDark}` : '1px solid transparent',
                  }}
                >
                  {chip.label} {chip.count}
                </Button>
              );
            })}
          </Stack>
        </Box>

        <McTicketTable tickets={filteredTickets} actionLabel="ดูสถานะ" onAction={setSelected} />
      </Box>

      {/* SLA Card matching 07.png */}
      <Box sx={{ ...mcCardSx, p: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 800 }}>
          SLA งานซ่อม
        </Typography>
        <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
          คำนวณจากใบงานในฐานข้อมูล
        </Typography>

        <Grid container spacing={3} alignItems="center" sx={{ mt: 1 }}>
          <Grid
            size={{ xs: 12, sm: 4 }}
            sx={{ display: 'flex', justifyContent: { xs: 'flex-start', sm: 'center' } }}
          >
            <McDonutChart
              size={148}
              thickness={18}
              trackColor="#e5ebe7"
              textColor={MC_COLORS.greenDark}
              subTextColor={MC_COLORS.textSecondary}
              centerLabel={`${slaPct}%`}
              centerSublabel="ปิดภายใน 1 วัน"
              segments={[
                { value: slaPct, color: MC_COLORS.greenDark },
                { value: Math.max(0, 100 - slaPct), color: '#e5ebe7' },
              ]}
            />
          </Grid>
          <Grid size={{ xs: 4, sm: 2.6 }}>
            <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
              งานปิดแล้ว
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.5 }}>
              {closedTickets.length} งาน
            </Typography>
          </Grid>
          <Grid size={{ xs: 4, sm: 2.6 }}>
            <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
              เวลาเฉลี่ยงานปิด
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.5 }}>
              {avgClosedHours.toFixed(1)} ชม.
            </Typography>
          </Grid>
          <Grid size={{ xs: 4, sm: 2.8 }}>
            <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
              เกิน 48 ชม.
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.5 }}>
              {overSlaCount} งาน
            </Typography>
          </Grid>
        </Grid>
      </Box>

      <TicketDetailModal
        ticket={selected}
        onClose={() => setSelected(null)}
        onUpdated={handleTicketUpdated}
      />
    </McPageShell>
  );
}
