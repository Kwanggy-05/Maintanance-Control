import type { RealtimeReportState } from './use-realtime-report';
import type { ReportFilters } from '../report-export/report-format';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LinearProgress from '@mui/material/LinearProgress';

import { Iconify } from 'src/components/iconify';

import { JobTable } from './job-table';
import { PeriodDates } from './period-picker';
import { ReportExportMenu } from './export-menu';
import { ManpowerField } from './manpower-field';
import { McPageShell } from '../components/mc-shell';
import { McDonutChart } from '../components/mc-charts';
import { REFRESH_SECONDS } from './use-realtime-report';
import { McKpiTile, McSectionCard } from '../components/mc-ui';
import { kpiTiles, yearOptions, sectionCards } from './summary';
import {
  mcCardSx,
  mcInputSx,
  MC_COLORS,
  mcDarkBtnSx,
  mcOutlinedBtnSx,
  TICKET_STATUS_META,
} from '../theme';
import {
  periodText,
  withCategoryColors,
  REPORT_PERIOD_OPTIONS,
  REPORT_SECTION_OPTIONS,
} from '../report-export/report-format';

// ----------------------------------------------------------------------

type Props = { report: RealtimeReportState };

function FilterBar({ report }: Props) {
  const { filters, changeFilters, resetFilters, updatedAt, loading, failed } = report;

  const select = (
    key: 'period' | 'year' | 'section' | 'status' | 'category',
    label: string,
    options: { value: string; label: string }[],
    width: number
  ) => (
    <TextField
      select
      size="small"
      label={label}
      value={filters[key]}
      onChange={(event) => changeFilters({ [key]: event.target.value } as Partial<ReportFilters>)}
      sx={{ ...mcInputSx, width }}
    >
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );

  let freshness = updatedAt
    ? `อัปเดตล่าสุด ${updatedAt.toLocaleTimeString('th-TH')} · อัปเดตอัตโนมัติทุก ${REFRESH_SECONDS} วินาที`
    : '';
  if (loading) freshness = 'กำลังโหลด...';
  if (failed) freshness = 'โหลดไม่สำเร็จ กำลังแสดงข้อมูลชุดก่อนหน้า';

  return (
    <Box sx={{ ...mcCardSx, p: 2.5, mb: 2.5 }}>
      <Stack direction="row" spacing={2} alignItems="flex-start" justifyContent="space-between">
        <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
          {select('period', 'ช่วงเวลา', REPORT_PERIOD_OPTIONS, 140)}
          <PeriodDates report={report} />
          {filters.period === 'yearly' &&
            select(
              'year',
              'ปี',
              yearOptions(report.thisYear).map((year) => ({
                value: year,
                label: String(Number(year) + 543),
              })),
              110
            )}
          {select('section', 'ส่วนงาน', REPORT_SECTION_OPTIONS, 220)}
          {select(
            'status',
            'สถานะงาน',
            [
              { value: 'all', label: 'ทุกสถานะ' },
              ...Object.entries(TICKET_STATUS_META).map(([value, meta]) => ({
                value,
                label: meta.label,
              })),
            ],
            180
          )}
          {select(
            'category',
            'ประเภทงาน',
            [
              { value: 'all', label: 'ทุกประเภทงาน' },
              ...report.report.categoryNames.map((name) => ({ value: name, label: name })),
            ],
            180
          )}
        </Stack>
        <ReportExportMenu report={report} />
      </Stack>

      <Stack
        direction="row"
        spacing={2}
        flexWrap="wrap"
        useFlexGap
        alignItems="center"
        justifyContent="space-between"
        sx={{ mt: 1.25, fontSize: 13, color: MC_COLORS.textSecondary }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box sx={{ fontWeight: 700, color: MC_COLORS.greenText }}>{periodText(filters)}</Box>
          <Button size="small" onClick={resetFilters} sx={{ color: MC_COLORS.greenText }}>
            ล้างตัวกรอง
          </Button>
        </Stack>
        <Box role="status">{freshness}</Box>
      </Stack>
    </Box>
  );
}

function SectionCards({ report }: Props) {
  return sectionCards(report).map((card) => (
    <Grid key={card.key} size={{ xs: 12, md: 4 }}>
      <Box
        sx={{
          p: 2.25,
          height: 1,
          borderRadius: '16px',
          bgcolor: card.bg,
          border: `1px solid ${card.border}`,
        }}
      >
        <Stack direction="row" spacing={1} justifyContent="space-between" alignItems="flex-start">
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: card.color }}>
              {card.title}
            </Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              อัตราปิดงาน
            </Typography>
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 800, color: card.color }}>
            {card.percent}%
          </Typography>
        </Stack>
        <Box sx={{ mt: 1, fontSize: 12.5, color: MC_COLORS.textSecondary }}>{card.meta}</Box>
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          justifyContent="space-between"
          sx={{ mt: 1, minHeight: 30, fontSize: 12.5, color: MC_COLORS.textSecondary }}
        >
          {card.team ? (
            <ManpowerField report={report} team={card.team} label={`กำลังพล${card.title}`} />
          ) : (
            <span>กำลังพล {card.people} คน</span>
          )}
          <span>{card.perPerson}</span>
        </Stack>
      </Box>
    </Grid>
  ));
}

function CategoryCharts({ report }: Props) {
  const categories = withCategoryColors(report.report.categories);
  const dot = (color: string) => (
    <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
  );
  if (categories.length === 0) return null;

  return (
    <Grid container spacing={2} sx={{ mb: 2.5 }}>
      <Grid size={{ xs: 12, lg: 7 }}>
        <McSectionCard
          title="ปริมาณงานแยกตามประเภท"
          sx={{ height: 1 }}
          contentSx={{ px: 2.5, pt: 0.5, pb: 2.5 }}
        >
          <Stack spacing={1.75}>
            {categories.map((category) => (
              <Stack key={category.name} direction="row" spacing={1.5} alignItems="center">
                {dot(category.color)}
                <Typography variant="body2" noWrap sx={{ width: 150, fontWeight: 600 }}>
                  {category.name}
                </Typography>
                <LinearProgress
                  variant="determinate"
                  aria-label={category.name}
                  value={category.percent}
                  sx={{
                    flexGrow: 1,
                    height: 10,
                    borderRadius: 99,
                    bgcolor: MC_COLORS.neutralSoft,
                    '&::before': { display: 'none' },
                    '& .MuiLinearProgress-bar': { bgcolor: category.color, borderRadius: 99 },
                  }}
                />
                <Typography variant="body2" sx={{ width: 34, textAlign: 'right', fontWeight: 800 }}>
                  {category.count}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ width: 44, textAlign: 'right', color: MC_COLORS.textSecondary }}
                >
                  {category.percent}%
                </Typography>
              </Stack>
            ))}
          </Stack>
        </McSectionCard>
      </Grid>

      <Grid size={{ xs: 12, lg: 5 }}>
        <McSectionCard
          title="สัดส่วนประเภทงาน"
          sx={{ height: 1 }}
          contentSx={{ px: 2.5, pt: 0.5, pb: 2.5 }}
        >
          <Stack direction="row" spacing={3} alignItems="center" justifyContent="center">
            <McDonutChart
              size={156}
              thickness={22}
              trackColor={MC_COLORS.neutralSoft}
              textColor={MC_COLORS.textPrimary}
              subTextColor={MC_COLORS.textSecondary}
              centerLabel={`${report.report.kpi.total}`}
              centerSublabel="งานทั้งหมด"
              segments={categories.map((category) => ({
                value: category.count,
                color: category.color,
                label: category.name,
              }))}
            />
            <Stack spacing={1} sx={{ minWidth: 165 }}>
              {categories.map((category) => (
                <Stack key={category.name} direction="row" spacing={1} alignItems="center">
                  {dot(category.color)}
                  <Typography variant="caption" sx={{ flexGrow: 1, fontWeight: 600 }}>
                    {category.name}
                  </Typography>
                  <Typography variant="caption" sx={{ fontWeight: 800 }}>
                    {category.count}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>
        </McSectionCard>
      </Grid>
    </Grid>
  );
}

function LineCard({ report }: Props) {
  return (
    <McSectionCard
      title="สรุป KPI สำหรับส่ง LINE"
      subtitle="เรียบเรียงตามช่วงเวลาและส่วนงานที่เลือก แก้ไขข้อความก่อนคัดลอกได้"
      contentSx={{ px: 2.5, pb: 2.5 }}
      action={
        <Stack direction="row" spacing={1}>
          {report.lineEdited && (
            <Button
              size="small"
              startIcon={<Iconify icon="solar:restart-bold" width={16} />}
              onClick={report.resetLineText}
              sx={mcOutlinedBtnSx}
            >
              ใช้ข้อความล่าสุด
            </Button>
          )}
          <Button
            size="small"
            startIcon={<Iconify icon="solar:download-bold" width={16} />}
            onClick={report.downloadLine}
            sx={mcOutlinedBtnSx}
          >
            ดาวน์โหลด .txt
          </Button>
          <Button
            size="small"
            startIcon={<Iconify icon="solar:copy-bold" width={16} />}
            onClick={() => void report.copyLine()}
            sx={mcDarkBtnSx}
          >
            คัดลอก
          </Button>
        </Stack>
      }
    >
      <TextField
        fullWidth
        multiline
        minRows={10}
        maxRows={20}
        value={report.lineText}
        onChange={(event) => report.setLineText(event.target.value)}
        slotProps={{ htmlInput: { 'aria-label': 'ข้อความสรุป KPI สำหรับส่ง LINE' } }}
        sx={{ ...mcInputSx, '& textarea': { fontSize: 13.5, lineHeight: 1.7 } }}
      />
    </McSectionCard>
  );
}

export function DesktopRealtimeReport({ report }: Props) {
  return (
    <McPageShell
      title="รายงาน Real-time"
      subtitle="ตัวกรองชุดเดียวใช้กับทั้งหน้าและทุกไฟล์ที่ส่งออก"
    >
      <FilterBar report={report} />

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {kpiTiles(report.report).map((tile) => (
          <Grid key={tile.label} size={{ xs: 12, md: 4 }}>
            <McKpiTile {...tile} />
          </Grid>
        ))}
        <SectionCards report={report} />
      </Grid>

      <CategoryCharts report={report} />
      <JobTable report={report} />
      <LineCard report={report} />
    </McPageShell>
  );
}
