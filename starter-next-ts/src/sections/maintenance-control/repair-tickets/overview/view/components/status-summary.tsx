import type { StatusGroup } from '../../../shared/utils';
import type { RepairTicket } from '../../../../mock-data';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { McDonutChart } from '../../../../components/mc-charts';
import { isOpen, countByGroup, STATUS_GROUPS } from '../../../shared/utils';
import { mcCardSx, MC_COLORS, TICKET_STATUS_META } from '../../../../theme';

// ----------------------------------------------------------------------

const STATUS_ROW_GRID = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) 56px 64px 16px',
  columnGap: 1.5,
  alignItems: 'center',
};

// Lighter than the status dots: these sit on the dark green banner.
const SEGMENT_COLORS: Record<StatusGroup, string> = {
  waiting: '#fbbf24',
  repairing: '#60a5fa',
  waiting_parts: '#fb923c',
  waiting_inspect: '#2dd4bf',
  pending_cancel: '#f87171',
  closed: '#4ade80',
  cancelled: '#94a3b8',
};

type Props = {
  tickets: RepairTicket[];
  onStatusClick: (status: StatusGroup | 'all') => void;
};

export function StatusSummary({ tickets, onStatusClick }: Props) {
  const counts = countByGroup(tickets);
  const inProgress = tickets.filter(isOpen).length - counts.waiting;
  const pct = (n: number) => `${((n / (tickets.length || 1)) * 100).toFixed(1)}%`;

  return (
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
            component="button"
            type="button"
            onClick={() => onStatusClick('all')}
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
              font: 'inherit',
              cursor: 'pointer',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.24)' },
            }}
          >
            <Typography variant="body2" sx={{ opacity: 0.9 }}>
              ใบงานทั้งหมด
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              {tickets.length}
            </Typography>
            <Iconify icon="eva:arrow-ios-forward-fill" width={16} />
          </Box>
        </Box>

        <McDonutChart
          size={146}
          thickness={18}
          centerLabel={pct(counts.closed)}
          centerSublabel="ปิดงานแล้ว"
          segments={STATUS_GROUPS.map((g) => ({
            value: counts[g.key],
            color: SEGMENT_COLORS[g.key],
            label: g.label,
          }))}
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
            {counts.waiting}
          </Typography>
        </Box>
        <Box sx={{ flex: 1, px: 2 }}>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
            กำลังดำเนินการ
          </Typography>
          <Typography variant="h3" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
            {inProgress}
          </Typography>
        </Box>
        <Box sx={{ flex: 1, pl: 2 }}>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
            ปิดงานแล้ว
          </Typography>
          <Typography variant="h3" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
            {counts.closed}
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
        {STATUS_GROUPS.map((row) => (
          <Box
            key={row.key}
            component="button"
            type="button"
            onClick={() => onStatusClick(row.key)}
            sx={{
              ...STATUS_ROW_GRID,
              py: 1.4,
              width: 1,
              border: 0,
              font: 'inherit',
              color: 'inherit',
              textAlign: 'left',
              bgcolor: 'transparent',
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
                  bgcolor: TICKET_STATUS_META[row.key].dotColor,
                  flexShrink: 0,
                }}
              />
              <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                {row.label}
              </Typography>
            </Stack>
            <Typography variant="body2" sx={{ fontWeight: 800, textAlign: 'right' }}>
              {counts[row.key]}
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: MC_COLORS.textSecondary, textAlign: 'right' }}
            >
              {pct(counts[row.key])}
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
  );
}
