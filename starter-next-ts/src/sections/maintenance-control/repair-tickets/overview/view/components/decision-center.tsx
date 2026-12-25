import type { RepairTicket } from '../../../../mock-data';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS } from '../../../../theme';
import { isOpen, isCritical } from '../../../shared/utils';

// ----------------------------------------------------------------------

type Props = {
  tickets: RepairTicket[];
  lowStockCount: number;
  dbConnected: boolean;
  onSelect: (ticket: RepairTicket) => void;
};

export function DecisionCenter({ tickets, lowStockCount, dbConnected, onSelect }: Props) {
  const [showAllPending, setShowAllPending] = useState(false);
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

  const pendingTickets = tickets
    .filter(isOpen)
    .sort(
      (a, b) => Number(isCritical(b)) - Number(isCritical(a)) || b.durationHours - a.durationHours
    );
  const visiblePendingTickets = showAllPending ? pendingTickets : pendingTickets.slice(0, 5);
  const nextTicket = pendingTickets[0];

  return (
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
          <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.25, fontSize: { xs: 20, md: 28 } }}>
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
          <Box component="span">{isDbConnected ? 'ข้อมูลเชื่อมต่อปกติ' : 'ข้อมูลไม่เชื่อมต่อ'}</Box>
        </Box>
      </Stack>

      {/* Next best action */}
      <Box
        onClick={() => nextTicket && onSelect(nextTicket)}
        sx={{
          p: 2,
          mb: 2.5,
          borderRadius: '14px',
          bgcolor: 'rgba(247, 190, 22, 0.14)',
          border: '1px solid rgba(247, 190, 22, 0.38)',
          display: 'flex',
          alignItems: 'center',
          gap: 1.75,
          cursor: nextTicket ? 'pointer' : 'default',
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
                value: pendingTickets.filter(isCritical).length,
                sub: 'เกิน SLA หรือเร่งด่วน',
                color: '#ffffff',
              },
              {
                label: 'รอรับงาน',
                value: pendingTickets.filter((t) => t.status === 'waiting').length,
                sub: 'ต้องมอบหมายช่าง',
                color: '#fb923c',
              },
              {
                label: 'รออะไหล่',
                value: pendingTickets.filter((t) => t.status === 'waiting_parts').length,
                sub: 'ต้องติดตามสต๊อก',
                color: '#ffffff',
              },
              {
                label: 'สต๊อกต่ำ/หมด',
                value: lowStockCount,
                sub: 'ถึงเกณฑ์ขั้นต่ำ',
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
            <Grid size={{ xs: 12 }} sx={{ display: { xs: 'none', md: 'block' } }}>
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
                    onClick={() => onSelect(t)}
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
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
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
  );
}
