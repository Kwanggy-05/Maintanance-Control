import type { SlaSummary } from '../../../../types';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';

import { mcCardSx, MC_COLORS } from '../../../../theme';
import { McDonutChart } from '../../../../components/mc-charts';

// ----------------------------------------------------------------------

export function SlaCard({ sla }: { sla: SlaSummary }) {
  return (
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
        </Grid>
        <Grid size={{ xs: 4, sm: 2.6 }}>
          <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
            งานปิดแล้ว
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.5 }}>
            {sla.closedCount} งาน
          </Typography>
        </Grid>
        <Grid size={{ xs: 4, sm: 2.6 }}>
          <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
            เวลาเฉลี่ยงานปิด
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.5 }}>
            {sla.averageClosedHours.toFixed(1)} ชม.
          </Typography>
        </Grid>
        <Grid size={{ xs: 4, sm: 2.8 }}>
          <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
            เกิน 48 ชม.
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.5 }}>
            {sla.overdueCount} งาน
          </Typography>
        </Grid>
      </Grid>
    </Box>
  );
}
