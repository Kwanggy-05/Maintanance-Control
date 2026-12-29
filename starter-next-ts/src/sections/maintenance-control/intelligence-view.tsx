'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { IntelligenceData } from './types';
import type { IconifyProps } from 'src/components/iconify';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import { DataGrid } from '@mui/x-data-grid';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { McPageShell } from './components/mc-shell';
import { useIsMobile } from './mobile/use-is-mobile';
import { s, MobileFlag, MobilePageHead } from './mobile/mobile-ui';
import { mcCardSx, MC_COLORS, mcDataGridSx, mcDataGridLocaleText } from './theme';

// ----------------------------------------------------------------------

export function IntelligenceView({ data }: { data: IntelligenceData }) {
  const { machines, summary } = data;
  const isMobile = useIsMobile();
  const [openMachineId, setOpenMachineId] = useState<string | null>(null);
  const suggestions = [...machines].sort(
    (a, b) => b.repeatCount - a.repeatCount || b.breakdowns - a.breakdowns
  );

  if (isMobile) {
    const kpis: {
      label: string;
      value: string;
      sub: string;
      icon: IconifyProps['icon'];
      warn: boolean;
    }[] = [
      {
        label: 'Breakdown ทั้งหมด',
        value: summary.breakdowns.toLocaleString(),
        sub: 'ครั้ง',
        icon: 'solar:danger-triangle-bold',
        warn: false,
      },
      {
        label: 'เครื่อง/จุดงาน',
        value: summary.linkedMachines.toLocaleString(),
        sub: 'จุด',
        icon: 'solar:box-minimalistic-bold',
        warn: false,
      },
      {
        label: 'Repeat Breakdown',
        value: summary.repeatBreakdowns.toLocaleString(),
        sub: 'ครั้ง',
        icon: 'solar:restart-bold',
        warn: true,
      },
      {
        label: 'MTTR เฉลี่ย',
        value: `${summary.avgMttrHours.toFixed(1)} ชม.`,
        sub: 'เวลาซ่อมเฉลี่ย',
        icon: 'solar:clock-circle-bold',
        warn: false,
      },
    ];

    return (
      <McPageShell hideHeader title="Maintenance Intelligence" subtitle="รายงานและวิเคราะห์">
        <div className={s.root}>
          <MobilePageHead
            title="Maintenance Intelligence"
            subtitle="วิเคราะห์ Breakdown ซ้ำและอายุการใช้งานเครื่องจักร"
            flags={
              <MobileFlag tone="yellow" icon="solar:info-circle-bold">
                ข้อมูลจากงานซ่อมย้อนหลัง
              </MobileFlag>
            }
          />

          <div className={`${s.grid2} ${s.mb12}`}>
            {kpis.map((kpi) => (
              <div
                key={kpi.label}
                className={`${s.stat} ${s.intelStat} ${kpi.warn ? s.intelStatWarn : ''}`}
              >
                <div className={s.rowBetween}>
                  <span className={s.statLabel}>{kpi.label}</span>
                  <span className={s.statIc}>
                    <Iconify icon={kpi.icon} width={15} />
                  </span>
                </div>
                <b className={s.statNum} style={{ fontSize: 23 }}>
                  {kpi.value}
                </b>
                <span className={s.statSub}>{kpi.sub}</span>
              </div>
            ))}
          </div>

          <div className={s.insightStrip}>
            <Iconify
              icon="solar:info-circle-bold"
              width={17}
              style={{ flex: '0 0 auto', marginTop: 2 }}
            />
            <span>
              พบ <b>{summary.repeatBreakdowns} ครั้ง</b> ที่เป็น Breakdown ซ้ำจาก{' '}
              {summary.linkedMachines} จุดงาน — ควรเพิ่มความถี่ PM ในเครื่องที่มี Repeat สูง
            </span>
          </div>

          <div className={s.sectionHead}>
            <div>
              <h2>Machine History &amp; Reliability</h2>
              <p className={s.sectionSub}>
                MTTR = เวลาซ่อมเฉลี่ย · MTBF = ช่วงเวลาเฉลี่ยระหว่างการเสีย
              </p>
            </div>
            <span className={s.hint}>{machines.length} เครื่อง</span>
          </div>

          <div className={s.machineList}>
            {suggestions.length === 0 ? (
              <div className={s.emptyBox}>ยังไม่มีข้อมูลอุปกรณ์</div>
            ) : (
              suggestions.map((machine) => {
                const isOpen = openMachineId === machine.id;
                return (
                  <article key={machine.id} className={s.machineCard}>
                    <button
                      type="button"
                      className={s.machineHead}
                      aria-expanded={isOpen}
                      onClick={() => setOpenMachineId(isOpen ? null : machine.id)}
                    >
                      <span className={s.machineIc}>
                        <Iconify icon="solar:settings-bold-duotone" width={18} />
                      </span>
                      <span className={s.machineName}>
                        <b>{machine.name}</b>
                        <small>{machine.subtitle}</small>
                      </span>
                      <span className={s.repeatBadge}>ซ้ำ {machine.repeatCount}</span>
                      <Iconify
                        icon="eva:arrow-ios-downward-fill"
                        width={16}
                        className={`${s.machineChevron} ${isOpen ? s.machineChevronOpen : ''}`}
                      />
                    </button>
                    <div className={s.machineMetrics}>
                      <div>
                        <span>เสีย</span>
                        <b>{machine.breakdowns}</b>
                      </div>
                      <div>
                        <span>ปิดแล้ว</span>
                        <b>{machine.closed}</b>
                      </div>
                      <div>
                        <span>MTTR</span>
                        <b>{machine.mttrHours.toFixed(1)} ชม.</b>
                      </div>
                      <div>
                        <span>MTBF</span>
                        <b>{machine.mtbfHours ? `${machine.mtbfHours.toFixed(1)} ชม.` : '-'}</b>
                      </div>
                    </div>
                    {isOpen ? (
                      <div className={s.machineNote}>
                        <Iconify
                          icon="solar:info-circle-bold"
                          width={15}
                          style={{ flex: '0 0 auto', marginTop: 2 }}
                        />
                        <div>
                          <b>แนะนำ PM ทุก {machine.pmIntervalDays} วัน</b>
                          <p>{machine.pmNote}</p>
                        </div>
                      </div>
                    ) : (
                      <div className={s.machineFoot}>
                        <span>
                          <Iconify icon="solar:calendar-date-bold" width={13} />
                          แนะนำ PM ทุก {machine.pmIntervalDays} วัน
                        </span>
                        <span className={s.machineMore}>ดูข้อเสนอ PM</span>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>

          <div className={s.sectionHead}>
            <div>
              <h2>PM Suggestions</h2>
              <p className={s.sectionSub}>ข้อเสนอจากรูปแบบ Breakdown ที่เกิดซ้ำ</p>
            </div>
          </div>

          <div className={s.pmSuggestionList}>
            {suggestions.length === 0 ? (
              <div className={s.emptyBox}>ยังไม่มีข้อเสนอ PM</div>
            ) : (
              suggestions.map((machine) => (
                <article key={machine.id} className={s.pmCard}>
                  <div className={`${s.rowBetween} ${s.mb8}`}>
                    <span
                      className={s.pmDays}
                      style={
                        machine.pmIntervalDays <= 14
                          ? undefined
                          : { background: '#fff7ed', color: MC_COLORS.warning }
                      }
                    >
                      แนะนำทุก {machine.pmIntervalDays} วัน
                    </span>
                    <span className={`${s.pill} ${s.pillNeutral}`}>
                      ซ้ำ {machine.repeatCount} ครั้ง
                    </span>
                  </div>
                  <h3>{machine.name}</h3>
                  <p className={s.pmMeta}>
                    พบ Breakdown {machine.breakdowns} ครั้ง และเหตุซ้ำ {machine.repeatCount} ครั้ง
                  </p>
                  <p className={s.pmNote}>{machine.pmNote}</p>
                </article>
              ))
            )}
          </div>
        </div>
      </McPageShell>
    );
  }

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
      subtitle="วิเคราะห์ Breakdown ซ้ำและอายุการใช้งานเครื่องจักร"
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
                        color: m.pmIntervalDays <= 14 ? MC_COLORS.orange : MC_COLORS.warning,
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
