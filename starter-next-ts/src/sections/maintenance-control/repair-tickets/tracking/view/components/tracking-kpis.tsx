import type { RepairTicket } from '../../../../mock-data';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { isOpen } from '../../../shared/utils';
import { mcCardSx, MC_COLORS } from '../../../../theme';
import { useMcCurrentUser } from '../../../../context/current-user-context';

// ----------------------------------------------------------------------

export function TrackingKpis({ tickets }: { tickets: RepairTicket[] }) {
  const user = useMcCurrentUser();
  const userId = user && String(user.id);
  const open = tickets.filter(isOpen);
  const myQueue = open.filter((t) => userId && t.technicianId === userId).length;

  const cards = [
    {
      label: 'คิวงานคงเหลือทั้งหมด',
      value: open.length,
      note: 'งาน',
      icon: 'solar:bill-list-bold-duotone' as const,
    },
    {
      label: 'คิวใบงานของคุณ',
      value: myQueue || 'ไม่มีงานค้าง',
      note: myQueue ? 'งาน' : 'งานของคุณปิดครบแล้ว',
      icon: 'solar:clock-circle-bold' as const,
      highlight: true,
    },
    {
      label: 'ใบงานของคุณที่ยังเปิด',
      value: open.filter((t) => userId && t.reporterId === userId).length,
      note: 'งาน',
      icon: 'solar:check-circle-bold' as const,
    },
  ];

  return (
    <Grid container spacing={2} sx={{ mb: 2 }}>
      {cards.map((card) => (
        <Grid key={card.label} size={{ xs: 12, md: 4 }}>
          <Box
            sx={{
              ...mcCardSx,
              p: 2.5,
              height: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              ...(card.highlight && {
                border: `1.5px solid ${MC_COLORS.yellowPrimary}`,
                bgcolor: '#fffdf5',
              }),
            }}
          >
            <Box
              sx={{
                width: 48,
                height: 48,
                flexShrink: 0,
                borderRadius: '14px',
                bgcolor: card.highlight ? MC_COLORS.yellowSoft : MC_COLORS.greenSoft,
                color: card.highlight ? '#b88200' : MC_COLORS.greenPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Iconify icon={card.icon} width={24} />
            </Box>
            <Box>
              <Typography
                variant="caption"
                sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}
              >
                {card.label}
              </Typography>
              <Typography
                variant={typeof card.value === 'number' ? 'h4' : 'h5'}
                sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, lineHeight: 1.2 }}
              >
                {card.value}
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                {card.note}
              </Typography>
            </Box>
          </Box>
        </Grid>
      ))}
    </Grid>
  );
}
