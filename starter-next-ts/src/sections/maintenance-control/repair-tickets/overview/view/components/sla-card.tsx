import type { SlaSummary } from '../../../../types';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';

import { mcCardSx, MC_COLORS } from '../../../../theme';
import { McDonutChart } from '../../../../components/mc-charts';

// ----------------------------------------------------------------------

export function SlaCard({ sla }: { sla: SlaSummary }) {
  const rows = [
    { label: 'งานปิดแล้ว', value: `${sla.closedCount} งาน` },
    { label: 'เวลาเฉลี่ยงานปิด', value: `${sla.averageClosedHours.toFixed(1)} ชม.` },
    { label: 'งานเปิดที่เกิน 48 ชม.', value: `${sla.overdueCount} งาน`, alert: sla.overdueCount > 0 },
  ];

  return (
    <Box sx={{ ...mcCardSx, p: 2.5, height: 1 }}>
      <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
        SLA งานซ่อม
      </Typography>

      <Box sx={{ display: 'flex', justifyContent: 'center', my: 2.5 }}>
        <McDonutChart
          size={148}
          thickness={18}
          trackColor={MC_COLORS.track}
          textColor={MC_COLORS.greenDark}
          subTextColor={MC_COLORS.textSecondary}
          centerLabel={`${sla.closedInSlaPercent}%`}
          centerSublabel="ปิดภายใน 1 วัน"
          segments={[
            { value: sla.closedInSlaPercent, color: MC_COLORS.greenDark },
            { value: Math.max(0, 100 - sla.closedInSlaPercent), color: MC_COLORS.track },
          ]}
        />
      </Box>

      <Stack divider={<Divider />}>
        {rows.map((row) => (
          <Stack
            key={row.label}
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            spacing={2}
            sx={{ py: 1.25 }}
          >
            <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
              {row.label}
            </Typography>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 800, color: row.alert ? MC_COLORS.danger : MC_COLORS.textPrimary }}
            >
              {row.value}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}
