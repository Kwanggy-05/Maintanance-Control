import type { RepairTicket } from '../../../../mock-data';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { isCritical, prioritizePendingTickets } from '../../../shared/utils';
import { mcCardSx, MC_COLORS, mcPanelSx, mcOutlinedBtnSx } from '../../../../theme';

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

  const pendingTickets = prioritizePendingTickets(tickets);
  const visiblePendingTickets = showAllPending ? pendingTickets : pendingTickets.slice(0, 5);
  const nextTicket = pendingTickets[0];

  const stats = [
    {
      label: 'งานวิกฤต',
      value: pendingTickets.filter(isCritical).length,
      sub: 'เกิน SLA หรือเร่งด่วน',
    },
    {
      label: 'รอรับงาน',
      value: pendingTickets.filter((t) => t.status === 'waiting').length,
      sub: 'ต้องมอบหมายช่าง',
    },
    {
      label: 'รออะไหล่',
      value: pendingTickets.filter((t) => t.status === 'waiting_parts').length,
      sub: 'ต้องติดตามสต๊อก',
    },
    {
      label: 'สต๊อกต่ำ/หมด',
      value: lowStockCount,
      sub: 'ถึงเกณฑ์ขั้นต่ำ',
    },
  ];

  return (
    <Box sx={{ ...mcCardSx, p: { xs: 2, md: 2.5 }, mb: 3 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        spacing={1.25}
        sx={{ mb: 1.75 }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
            ศูนย์ช่วยตัดสินใจงานซ่อม
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            จัดลำดับงานที่ควรทำต่อจาก SLA ความเร่งด่วน และสต๊อก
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
            px: 1.25,
            py: 0.5,
            borderRadius: 99,
            bgcolor: isDbConnected ? MC_COLORS.greenSoft : MC_COLORS.dangerSoft,
            color: isDbConnected ? MC_COLORS.greenText : MC_COLORS.danger,
            fontSize: 12,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          <Box
            component="span"
            aria-hidden
            sx={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              bgcolor: isDbConnected ? '#16a34a' : '#dc2626',
              flexShrink: 0,
            }}
          />
          {isDbConnected ? 'ข้อมูลเชื่อมต่อปกติ' : 'ข้อมูลไม่เชื่อมต่อ'}
        </Box>
      </Stack>

      {/* Next best action */}
      <Box
        onClick={() => nextTicket && onSelect(nextTicket)}
        sx={{
          ...mcPanelSx,
          bgcolor: MC_COLORS.yellowSoft,
          borderColor: MC_COLORS.yellowBorder,
          p: 1.5,
          mb: 2,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          cursor: nextTicket ? 'pointer' : 'default',
        }}
      >
        <Box
          sx={{
            width: 34,
            height: 34,
            borderRadius: '10px',
            bgcolor: MC_COLORS.yellowPrimary,
            color: MC_COLORS.onYellow,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Iconify icon="eva:star-fill" width={18} />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.yellowText }}>
            ควรดำเนินการก่อน
          </Typography>
          <Typography variant="body2" noWrap sx={{ fontWeight: 700, color: MC_COLORS.textPrimary }}>
            {nextTicket
              ? `${nextTicket.id} · ${nextTicket.issue}`
              : 'ไม่มีใบงานที่ต้องดำเนินการ'}
          </Typography>
        </Box>
      </Box>

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        {stats.map((card) => (
          <Grid key={card.label} size={{ xs: 6, md: 3 }}>
            <Box sx={{ ...mcPanelSx, p: { xs: 1.25, md: 1.75 }, height: 1 }}>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
                {card.label}
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, my: 0.25 }}>
                {card.value}
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                {card.sub}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      <Box sx={{ ...mcPanelSx, p: { xs: 1.5, md: 2 } }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ mb: 1.25 }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
            ลำดับงานที่ควรดำเนินการ
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            {pendingTickets.length} งานคงค้าง
          </Typography>
        </Stack>

        {pendingTickets.length === 0 ? (
          <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary, py: 1 }}>
            ไม่มีใบงานที่ต้องดำเนินการ
          </Typography>
        ) : (
          <Stack
            spacing={1}
            sx={
              showAllPending
                ? {
                    maxHeight: 380,
                    overflowY: 'auto',
                    pr: 0.5,
                    scrollbarWidth: 'thin',
                  }
                : undefined
            }
          >
            {visiblePendingTickets.map((t, index) => {
              const severity = t.critical ? 'วิกฤต' : (t.urgency ?? 'ปกติ');
              const severityBg =
                severity === 'วิกฤต' ? MC_COLORS.dangerSoft : severity === 'เร่งด่วน' ? MC_COLORS.orangeSoft : MC_COLORS.neutralSoft;
              const severityColor =
                severity === 'วิกฤต' ? MC_COLORS.danger : severity === 'เร่งด่วน' ? MC_COLORS.orange : MC_COLORS.textSecondary;

              return (
                <Stack
                  key={t.id}
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1.5}
                  onClick={() => onSelect(t)}
                  sx={{
                    p: 1.25,
                    borderRadius: '10px',
                    cursor: 'pointer',
                    flexShrink: 0,
                    bgcolor: '#ffffff',
                    border: `1px solid ${MC_COLORS.cardBorder}`,
                    '&:hover': { bgcolor: MC_COLORS.surfaceSoft },
                  }}
                >
                  <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                    <Box
                      sx={{
                        width: 26,
                        height: 26,
                        borderRadius: '8px',
                        bgcolor: MC_COLORS.greenSoft,
                        color: MC_COLORS.greenText,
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
                        title={`${t.id} · ${t.issue}`}
                        sx={{ fontWeight: 700, color: MC_COLORS.textPrimary }}
                      >
                        {t.id} · {t.issue}
                      </Typography>
                      <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                        ตรวจสอบสต๊อกหรือมอบหมายช่างผู้รับผิดชอบ
                      </Typography>
                    </Box>
                  </Stack>

                  <Box
                    sx={{
                      px: 1.25,
                      py: 0.5,
                      borderRadius: '8px',
                      bgcolor: severityBg,
                      color: severityColor,
                      textAlign: 'center',
                      minWidth: 72,
                      flexShrink: 0,
                    }}
                  >
                    <Typography sx={{ fontSize: 10.5, fontWeight: 800, lineHeight: 1.15 }}>
                      {severity}
                    </Typography>
                    <Typography sx={{ fontSize: 10, fontWeight: 600 }}>
                      {t.durationText}
                    </Typography>
                  </Box>
                </Stack>
              );
            })}
          </Stack>
        )}

        {pendingTickets.length > 5 && (
          <Button
            size="small"
            variant="outlined"
            onClick={() => setShowAllPending((prev) => !prev)}
            sx={{ ...mcOutlinedBtnSx, mt: 1.5 }}
          >
            {showAllPending ? 'กลับไปแสดง 5 งานแรก' : 'แสดงงานคงค้างทั้งหมด'}
          </Button>
        )}
      </Box>
    </Box>
  );
}
