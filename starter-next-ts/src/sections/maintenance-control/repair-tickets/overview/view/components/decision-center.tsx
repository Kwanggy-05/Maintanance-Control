import type { RepairTicket } from '../../../../mock-data';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';

import { isCritical, priorityLabel, prioritizePendingTickets } from '../../../shared/utils';
import {
  mcCardSx,
  MC_COLORS,
  mcPanelSx,
  mcOutlinedBtnSx,
  TICKET_STATUS_META,
} from '../../../../theme';

// ----------------------------------------------------------------------

const FIRST_ROWS = 5;

const PRIORITY_COLORS: Record<ReturnType<typeof priorityLabel>, { bg: string; text: string }> = {
  วิกฤต: { bg: MC_COLORS.dangerSoft, text: MC_COLORS.danger },
  เกินกำหนด: { bg: MC_COLORS.dangerSoft, text: MC_COLORS.danger },
  เร่งด่วน: { bg: MC_COLORS.orangeSoft, text: MC_COLORS.orange },
  ปกติ: { bg: MC_COLORS.neutralSoft, text: MC_COLORS.textSecondary },
};

type Props = {
  tickets: RepairTicket[];
  lowStockCount: number;
  dbConnected: boolean;
  onSelect: (ticket: RepairTicket) => void;
};

export function DecisionCenter({ tickets, lowStockCount, dbConnected, onSelect }: Props) {
  const [showAll, setShowAll] = useState(false);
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

  const pending = prioritizePendingTickets(tickets);
  const visible = showAll ? pending : pending.slice(0, FIRST_ROWS);

  // Counts per status are in the status summary; only what it cannot tell is here.
  const stats = [
    { label: 'งานคงค้าง', value: pending.length },
    { label: 'งานที่ต้องเร่ง', value: pending.filter(isCritical).length, alert: true },
    { label: 'สต๊อกต่ำ/หมด', value: lowStockCount, alert: true },
  ];

  return (
    <Box sx={{ ...mcCardSx, p: { xs: 2, md: 2.5 }, mb: { xs: 1.5, md: 2.5 } }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ md: 'center' }}
        spacing={1.5}
        sx={{ mb: 1.75 }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
            ลำดับงานที่ควรดำเนินการ
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            งานที่เกิน 48 ชม. หรือเร่งด่วนมาก่อน แล้วเรียงตามเวลาที่ค้าง
          </Typography>
        </Box>

        <Stack direction="row" spacing={{ xs: 0.75, sm: 1 }}>
          {stats.map((stat) => (
            <Box
              key={stat.label}
              sx={{
                ...mcPanelSx,
                px: { xs: 0.75, sm: 1.5 },
                py: 0.75,
                flex: { xs: '1 1 auto', md: 'none' },
                minWidth: { xs: 0, md: 112 },
              }}
            >
              <Typography
                variant="caption"
                noWrap
                sx={{
                  display: 'block',
                  color: MC_COLORS.textSecondary,
                  fontWeight: 600,
                  fontSize: { xs: 11, sm: 12 },
                }}
              >
                {stat.label}
              </Typography>
              <Typography
                variant="h5"
                sx={{
                  fontWeight: 800,
                  lineHeight: 1.25,
                  color: stat.alert && stat.value > 0 ? MC_COLORS.danger : MC_COLORS.textPrimary,
                }}
              >
                {stat.value}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Stack>

      {/* The live region stays mounted, so screen readers announce the message when it appears. */}
      <Box role="status">
        {!isDbConnected && (
          <Typography
            variant="body2"
            sx={{
              mb: 1.5,
              px: 1.5,
              py: 1,
              fontWeight: 700,
              borderRadius: '10px',
              color: MC_COLORS.danger,
              bgcolor: MC_COLORS.dangerSoft,
            }}
          >
            เชื่อมต่อฐานข้อมูลไม่ได้ ตัวเลขที่เห็นอาจไม่ใช่ข้อมูลล่าสุด
          </Typography>
        )}
      </Box>

      {pending.length === 0 ? (
        <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary, py: 1 }}>
          ไม่มีใบงานที่ต้องดำเนินการ
        </Typography>
      ) : (
        <Stack
          spacing={1}
          sx={
            showAll
              ? { maxHeight: 480, overflowY: 'auto', pr: 0.5, scrollbarWidth: 'thin' }
              : undefined
          }
        >
          {visible.map((ticket, index) => {
            const first = index === 0;
            const priority = priorityLabel(ticket);
            const technician =
              ticket.technicianName && ticket.technicianName !== '-'
                ? `ช่าง ${ticket.technicianName}`
                : 'ยังไม่มีช่าง';

            return (
              <ButtonBase
                key={ticket.id}
                onClick={() => onSelect(ticket)}
                sx={{
                  p: { xs: 1, sm: 1.25 },
                  gap: { xs: 1, sm: 1.25 },
                  width: 1,
                  flexShrink: 0,
                  textAlign: 'left',
                  borderRadius: '10px',
                  bgcolor: first ? MC_COLORS.yellowSoft : MC_COLORS.cardBg,
                  border: `1px solid ${first ? MC_COLORS.yellowBorder : MC_COLORS.cardBorder}`,
                  '&:hover': { borderColor: first ? MC_COLORS.yellowDeep : MC_COLORS.greenPrimary },
                  '&:focus-visible': {
                    outline: `2px solid ${MC_COLORS.greenPrimary}`,
                    outlineOffset: -2,
                  },
                }}
              >
                <Box
                  sx={{
                    width: 26,
                    height: 26,
                    flexShrink: 0,
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 12,
                    fontWeight: 800,
                    borderRadius: '8px',
                    bgcolor: first ? MC_COLORS.yellowPrimary : MC_COLORS.greenSoft,
                    color: first ? MC_COLORS.onYellow : MC_COLORS.greenText,
                  }}
                >
                  {index + 1}
                </Box>

                <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                  <Typography
                    variant="body2"
                    title={`${ticket.id} · ${ticket.issue}`}
                    sx={{
                      fontWeight: 700,
                      color: MC_COLORS.textPrimary,
                      // A phone has room for only a few letters of the issue on one line.
                      display: '-webkit-box',
                      overflow: 'hidden',
                      overflowWrap: 'anywhere',
                      WebkitBoxOrient: 'vertical',
                      WebkitLineClamp: { xs: 3, sm: 2, md: 1 },
                    }}
                  >
                    {ticket.id} · {ticket.issue}
                  </Typography>
                  <Typography
                    variant="caption"
                    noWrap
                    sx={{ display: 'block', color: MC_COLORS.textSecondary }}
                  >
                    {TICKET_STATUS_META[ticket.status].label} · {technician}
                  </Typography>
                </Box>

                <Box
                  sx={{
                    px: { xs: 0.75, sm: 1.25 },
                    py: 0.5,
                    minWidth: { xs: 72, sm: 84 },
                    flexShrink: 0,
                    textAlign: 'center',
                    borderRadius: '8px',
                    bgcolor: PRIORITY_COLORS[priority].bg,
                    color: PRIORITY_COLORS[priority].text,
                  }}
                >
                  <Typography sx={{ fontSize: 11, fontWeight: 800, lineHeight: 1.25 }}>
                    {priority}
                  </Typography>
                  <Typography sx={{ fontSize: 11, fontWeight: 600, lineHeight: 1.35 }}>
                    {ticket.durationText}
                  </Typography>
                </Box>
              </ButtonBase>
            );
          })}
        </Stack>
      )}

      {pending.length > FIRST_ROWS && (
        <Button
          size="small"
          variant="outlined"
          onClick={() => setShowAll((prev) => !prev)}
          sx={{ ...mcOutlinedBtnSx, mt: 1.5 }}
        >
          {showAll ? `แสดง ${FIRST_ROWS} งานแรก` : `แสดงงานคงค้างทั้งหมด (${pending.length})`}
        </Button>
      )}
    </Box>
  );
}
