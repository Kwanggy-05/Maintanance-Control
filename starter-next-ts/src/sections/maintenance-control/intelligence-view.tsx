'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { IntelligenceData } from './types';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import { DataGrid } from '@mui/x-data-grid';
import Typography from '@mui/material/Typography';

import { McPageShell } from './components/mc-shell';
import { mcCardSx, MC_COLORS, mcDataGridSx, mcDataGridLocaleText } from './theme';

// ----------------------------------------------------------------------

export function IntelligenceView({ data }: { data: IntelligenceData }) {
  const { machines, summary } = data;
  const suggestions = [...machines].sort(
    (a, b) => b.repeatCount - a.repeatCount || b.breakdowns - a.breakdowns
  );

  const columns: GridColDef<IntelligenceData['machines'][number]>[] = [
    {
      field: 'name',
      headerName: 'เครื่องจักร/จุดงาน',
      flex: 1.6,
      minWidth: 190,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>{row.name}</Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
            {row.subtitle}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'breakdowns',
      headerName: 'เสีย',
      flex: 0.65,
      minWidth: 68,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>{row.breakdowns}</Typography>
      ),
    },
    {
      field: 'closed',
      headerName: 'ปิดแล้ว',
      flex: 0.65,
      minWidth: 72,
      align: 'right',
      headerAlign: 'right',
    },
    {
      field: 'mttrHours',
      headerName: 'MTTR',
      flex: 0.75,
      minWidth: 80,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value: number) => `${value.toFixed(1)} ชม.`,
    },
    {
      field: 'mtbfHours',
      headerName: 'MTBF',
      flex: 0.75,
      minWidth: 80,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value: number | null) => (value ? `${value.toFixed(1)} ชม.` : '-'),
    },
  ];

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

            <DataGrid
              rows={machines}
              columns={columns}
              getRowId={(row) => row.id}
              autoHeight
              disableRowSelectionOnClick
              showToolbar={false}
              rowHeight={60}
              columnHeaderHeight={44}
              pageSizeOptions={[10, 25, 50]}
              initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
              sx={mcDataGridSx}
              localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ยังไม่มีข้อมูลอุปกรณ์' }}
            />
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
