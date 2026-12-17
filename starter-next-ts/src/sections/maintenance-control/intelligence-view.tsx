'use client';

import type { IntelligenceData } from './server-data';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';

import { mcCardSx, MC_COLORS } from './theme';
import { McPageShell } from './components/mc-shell';

// ----------------------------------------------------------------------

export function IntelligenceView({ data }: { data: IntelligenceData }) {
  const { machines, summary } = data;
  const suggestions = [...machines].sort(
    (a, b) => b.repeatCount - a.repeatCount || b.breakdowns - a.breakdowns
  );

  return (
    <McPageShell
      title="Maintenance Intelligence"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* 4 KPI cards matching 20.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          { label: 'Breakdown ทั้งหมด', value: summary.breakdowns.toLocaleString() },
          { label: 'เครื่อง/จุดงาน', value: summary.linkedMachines.toLocaleString() },
          { label: 'Repeat Breakdown', value: summary.repeatBreakdowns.toLocaleString() },
          { label: 'MTTR เฉลี่ย', value: `${summary.avgMttrHours.toFixed(1)} ชม.` },
        ].map((k) => (
          <Grid key={k.label} size={{ xs: 6, md: 3 }}>
            <Box sx={{ ...mcCardSx, p: 2.5 }}>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>
                {k.label}
              </Typography>
              <Typography variant="h3" sx={{ fontWeight: 800, color: MC_COLORS.greenDark, mt: 0.75 }}>
                {k.value}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={2.5}>
        {/* Machine History & Reliability matching 20-21.png */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
            <Box sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                Machine History & Reliability
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                MTTR = เวลาซ่อมเฉลี่ย · MTBF = ช่วงเวลาเฉลี่ยระหว่างการเสีย
              </Typography>
            </Box>

            <TableContainer>
              <Table sx={{ minWidth: 640 }}>
                <TableHead>
                  <TableRow sx={{ bgcolor: '#f3f6f4' }}>
                    {['เครื่องจักร/จุดงาน', 'เสีย', 'ปิดแล้ว', 'MTTR', 'MTBF'].map((h) => (
                      <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12.5 }}>
                        {h}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {machines.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} sx={{ color: MC_COLORS.textMuted }}>
                        ยังไม่มีข้อมูลอุปกรณ์
                      </TableCell>
                    </TableRow>
                  ) : (
                    machines.map((m) => (
                      <TableRow key={m.id} hover>
                        <TableCell>
                          <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>{m.name}</Typography>
                          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                            {m.subtitle}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>{m.breakdowns}</TableCell>
                        <TableCell>{m.closed}</TableCell>
                        <TableCell>{m.mttrHours.toFixed(1)} ชม.</TableCell>
                        <TableCell>{m.mtbfHours ? `${m.mtbfHours.toFixed(1)} ชม.` : '-'}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </Grid>

        {/* PM Suggestions matching 20-21.png */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
            <Box sx={{ p: 2.5, borderBottom: `1px solid ${MC_COLORS.cardBorder}` }}>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                PM Suggestions
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                ข้อเสนอจากรูปแบบ Breakdown ที่เกิดซ้ำ
              </Typography>
            </Box>
            <Stack divider={<Box sx={{ borderBottom: `1px solid ${MC_COLORS.cardBorder}` }} />}>
              {suggestions.length === 0 ? (
                <Box sx={{ p: 2.25, color: MC_COLORS.textMuted, fontSize: 13 }}>
                  ยังไม่มีข้อเสนอ PM
                </Box>
              ) : (
                suggestions.map((m) => (
                  <Box key={m.id} sx={{ p: 2.25 }}>
                    <Typography
                      sx={{
                        fontSize: 11.5,
                        fontWeight: 800,
                        color: m.pmIntervalDays <= 14 ? '#c2410c' : '#b45309',
                      }}
                    >
                      แนะนำทุก {m.pmIntervalDays} วัน
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 800, my: 0.25 }}>
                      {m.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, display: 'block', mb: 0.5 }}>
                      พบ Breakdown {m.breakdowns} ครั้ง และเหตุซ้ำ {m.repeatCount} ครั้ง
                    </Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                      {m.pmNote}
                    </Typography>
                  </Box>
                ))
              )}
            </Stack>
          </Box>
        </Grid>
      </Grid>
    </McPageShell>
  );
}
