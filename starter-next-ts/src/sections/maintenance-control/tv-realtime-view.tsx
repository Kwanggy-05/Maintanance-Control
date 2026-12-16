'use client';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import LinearProgress from '@mui/material/LinearProgress';

import { RouterLink } from 'src/routes/components';
import { paths } from 'src/routes/paths';

import { INITIAL_TICKETS } from './mock-data';
import { MC_COLORS, TICKET_STATUS_META } from './theme';
import { McBrandBadge } from './components/mc-shell';
import { McDonutChart, McTvLineChart } from './components/mc-charts';

// ----------------------------------------------------------------------

const TV_STATUS_PILLS = [
  { label: 'ทุกใบงาน', count: 320, active: true },
  { label: 'รอช่างรับ', count: 14, color: '#fbbf24' },
  { label: 'รับงาน', count: 18, color: '#60a5fa' },
  { label: 'กำลังซ่อม', count: 4, color: '#38bdf8' },
  { label: 'รออะไหล่', count: 6, color: '#fb923c' },
  { label: 'รอผู้รับเหมา', count: 0, color: '#a78bfa' },
  { label: 'ซ่อมเสร็จ', count: 0, color: '#34d399' },
  { label: 'ต้องเปลี่ยนใหม่', count: 0, color: '#fb7185' },
  { label: 'รอตรวจรับ', count: 0, color: '#2dd4bf' },
  { label: 'ปิดงาน', count: 264, color: '#4ade80' },
  { label: 'ยกเลิกงาน', count: 18, color: '#94a3b8' },
];

export function TvRealtimeView() {
  const [paused, setPaused] = useState(false);
  const [clock, setClock] = useState('22:56:48');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(now.toLocaleTimeString('th-TH', { hour12: false }));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const overdueList = INITIAL_TICKETS.filter((t) => t.durationHours > 48 && t.status !== 'closed');
  const closedList = INITIAL_TICKETS.filter((t) => t.status === 'closed');
  const waitingList = INITIAL_TICKETS.filter((t) => t.status === 'waiting' || t.status === 'accepted');

  return (
    <Box
      sx={{
        bgcolor: MC_COLORS.tvBg,
        minHeight: 'calc(100vh - 64px)',
        color: '#ffffff',
        p: { xs: 2, md: 2.5 },
      }}
    >
      {/* Top TV Header */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ md: 'center' }}
        justifyContent="space-between"
        spacing={1.5}
        sx={{ pb: 1.5, borderBottom: `2px solid ${MC_COLORS.yellowPrimary}`, mb: 2 }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <McBrandBadge compact />
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            ภาพรวม เทคนิค Support DC
          </Typography>
          <Box sx={{ fontSize: 12, fontWeight: 700, color: '#4ade80' }}>● สด</Box>
        </Stack>

        <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
          <Box sx={{ textAlign: 'right' }}>
            <Typography sx={{ fontSize: 28, fontWeight: 800, color: MC_COLORS.yellowPrimary, lineHeight: 1 }}>
              {clock}
            </Typography>
            <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>
              15 ธันวาคม 2569
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              onClick={() => setPaused((p) => !p)}
              sx={{
                bgcolor: 'rgba(255,255,255,0.08)',
                color: '#ffffff',
                border: `1px solid ${MC_COLORS.tvBorder}`,
                borderRadius: '10px',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {paused ? 'เริ่มเลื่อน' : 'หยุดเลื่อน'}
            </Button>
            <Button
              size="small"
              onClick={() => {
                if (typeof document !== 'undefined') {
                  if (!document.fullscreenElement) {
                    document.documentElement.requestFullscreen?.().catch(() => {});
                  } else {
                    document.exitFullscreen?.().catch(() => {});
                  }
                }
              }}
              sx={{
                bgcolor: 'rgba(255,255,255,0.08)',
                color: '#ffffff',
                border: `1px solid ${MC_COLORS.tvBorder}`,
                borderRadius: '10px',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              เต็มหน้าจอ
            </Button>
            <Button
              component={RouterLink}
              href={paths.dashboard.maintenanceControl.overview}
              size="small"
              sx={{
                bgcolor: 'rgba(255,255,255,0.12)',
                color: '#ffffff',
                border: `1px solid ${MC_COLORS.tvBorder}`,
                borderRadius: '10px',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              กลับหน้าทำงาน
            </Button>
          </Stack>
        </Stack>
      </Stack>

      {/* Top Row KPI + Charts */}
      <Grid container spacing={1.5} sx={{ mb: 1.75 }}>
        <Grid size={{ xs: 6, md: 1.3 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: '#261417', border: '1px solid #6b252d', height: '100%' }}>
            <Typography sx={{ fontSize: 11.5, color: MC_COLORS.tvRed, fontWeight: 700 }}>เกิน 2 วัน</Typography>
            <Typography sx={{ fontSize: 34, fontWeight: 800, color: MC_COLORS.tvRed, my: 0.5 }}>18</Typography>
            <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>47% ของงานเปิด</Typography>
          </Box>
        </Grid>

        <Grid size={{ xs: 6, md: 1.3 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Typography sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.75)', fontWeight: 700 }}>งานเปิดอยู่</Typography>
            <Typography sx={{ fontSize: 34, fontWeight: 800, color: MC_COLORS.tvBlue, my: 0.5 }}>38</Typography>
            <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>ทุกงานที่ยังไม่ปิด</Typography>
          </Box>
        </Grid>

        <Grid size={{ xs: 6, md: 1.4 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Typography sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.75)', fontWeight: 700 }}>เข้า / ปิดวันนี้</Typography>
            <Typography sx={{ fontSize: 30, fontWeight: 800, my: 0.5 }}>
              <Box component="span" sx={{ color: MC_COLORS.tvBlue }}>5</Box>
              <Box component="span" sx={{ color: 'rgba(255,255,255,0.3)', mx: 0.5 }}>/</Box>
              <Box component="span" sx={{ color: MC_COLORS.tvGreen }}>4</Box>
            </Typography>
            <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>15 ธ.ค.</Typography>
          </Box>
        </Grid>

        <Grid size={{ xs: 6, md: 1.4 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Typography sx={{ fontSize: 11.5, color: 'rgba(255,255,255,0.75)', fontWeight: 700 }}>ปิดใน 24 ชม.</Typography>
            <Typography sx={{ fontSize: 32, fontWeight: 800, color: MC_COLORS.tvGreen, my: 0.5 }}>87%</Typography>
            <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.55)' }}>20/23 เดือนนี้</Typography>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 2.8 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
              <Typography sx={{ fontSize: 11.5, fontWeight: 700 }}>งานเข้าและปิด · 7 วัน</Typography>
              <Stack direction="row" spacing={1}>
                <Typography sx={{ fontSize: 9.5, color: MC_COLORS.tvBlue }}>— แจ้งเข้า</Typography>
                <Typography sx={{ fontSize: 9.5, color: MC_COLORS.tvGreen }}>— ปิดงาน</Typography>
              </Stack>
            </Stack>
            <McTvLineChart
              labels={['9 ธ.ค.', '10 ธ.ค.', '11 ธ.ค.', '12 ธ.ค.', '13 ธ.ค.', '14 ธ.ค.', '15 ธ.ค.']}
              seriesA={[2, 4, 3, 1, 2, 3, 5]}
              seriesB={[2, 3, 3, 2, 1, 2, 4]}
            />
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 2 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" sx={{ mb: 1.25 }}>
              <Typography sx={{ fontSize: 11.5, fontWeight: 700 }}>ประสิทธิภาพการปิดงาน</Typography>
              <Typography sx={{ fontSize: 10, color: 'rgba(255,255,255,0.55)' }}>ธันวาคม 2569</Typography>
            </Stack>
            <Stack spacing={1.75}>
              <Box>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.4 }}>
                  <Box>
                    <Typography sx={{ fontSize: 12, fontWeight: 700 }}>ซ่อมบำรุงเทคนิค</Typography>
                    <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.5)' }}>ปิด 40/58 · เปิด 18</Typography>
                  </Box>
                  <Typography sx={{ fontSize: 18, fontWeight: 800, color: MC_COLORS.tvGreen }}>69%</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={69} sx={{ height: 6, borderRadius: 99, bgcolor: 'rgba(255,255,255,0.1)', '& .MuiLinearProgress-bar': { bgcolor: MC_COLORS.tvGreen } }} />
              </Box>
              <Box>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.4 }}>
                  <Box>
                    <Typography sx={{ fontSize: 12, fontWeight: 700 }}>Support ASRS</Typography>
                    <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.5)' }}>ปิด 8/12 · เปิด 4</Typography>
                  </Box>
                  <Typography sx={{ fontSize: 18, fontWeight: 800, color: MC_COLORS.tvGreen }}>67%</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={67} sx={{ height: 6, borderRadius: 99, bgcolor: 'rgba(255,255,255,0.1)', '& .MuiLinearProgress-bar': { bgcolor: MC_COLORS.tvGreen } }} />
              </Box>
            </Stack>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 1.8 }}>
          <Box sx={{ p: 1.75, borderRadius: '14px', bgcolor: MC_COLORS.tvCard, border: `1px solid ${MC_COLORS.tvBorder}`, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
              <Typography sx={{ fontSize: 11.5, fontWeight: 700 }}>สัดส่วนใบงาน</Typography>
              <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.55)' }}>320 ใบงาน</Typography>
            </Stack>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <McDonutChart
                size={84}
                thickness={12}
                centerLabel="82%"
                centerSublabel="ปิดงาน"
                segments={[
                  { value: 264, color: MC_COLORS.tvGreen },
                  { value: 38, color: MC_COLORS.tvBlue },
                  { value: 18, color: '#64748b' },
                ]}
              />
              <Stack spacing={0.5} sx={{ fontSize: 10 }}>
                <Typography sx={{ fontSize: 10, color: MC_COLORS.tvGreen }}>● ปิดงาน 264</Typography>
                <Typography sx={{ fontSize: 10, color: MC_COLORS.tvBlue }}>● งานเปิด 38</Typography>
                <Typography sx={{ fontSize: 10, color: '#94a3b8' }}>● ยกเลิก 18</Typography>
              </Stack>
            </Stack>
          </Box>
        </Grid>
      </Grid>

      {/* Status Pill Strip */}
      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1.75 }}>
        {TV_STATUS_PILLS.map((pill) => (
          <Box
            key={pill.label}
            sx={{
              px: 1.5,
              py: 0.5,
              borderRadius: 99,
              fontSize: 11.5,
              fontWeight: 700,
              bgcolor: pill.active ? MC_COLORS.yellowPrimary : '#16231d',
              color: pill.active ? MC_COLORS.greenDark : '#e2e8f0',
              border: `1px solid ${pill.active ? MC_COLORS.yellowPrimary : MC_COLORS.tvBorder}`,
            }}
          >
            {!pill.active && (
              <Box component="span" sx={{ color: pill.color, mr: 0.6 }}>●</Box>
            )}
            {pill.label}{' '}
            <Box component="span" sx={{ color: pill.active ? MC_COLORS.greenDark : MC_COLORS.yellowPrimary }}>
              {pill.count}
            </Box>
          </Box>
        ))}
      </Stack>

      {/* 3 Bottom Wallboard Columns */}
      <Grid container spacing={1.75}>
        {[
          { title: 'งานค้าง', sub: 'งานเปิดที่แจ้งมาเกิน 2 วัน', count: overdueList.length, color: MC_COLORS.tvRed, items: overdueList, footerPrefix: 'ค้าง' },
          { title: 'ซ่อมแล้ว', sub: 'ซ่อมเสร็จ รอตรวจรับ หรือปิดงาน', count: closedList.length, color: MC_COLORS.tvGreen, items: closedList, footerPrefix: 'ปิดแล้ว' },
          { title: 'รอซ่อม', sub: 'รอช่างรับ หรือรับงานแล้วรอเริ่ม', count: waitingList.length, color: MC_COLORS.tvYellow, items: waitingList, footerPrefix: 'แจ้ง' },
        ].map((col) => (
          <Grid key={col.title} size={{ xs: 12, lg: 4 }}>
            <Box
              sx={{
                borderRadius: '16px',
                bgcolor: MC_COLORS.tvCard,
                border: `1px solid ${MC_COLORS.tvBorder}`,
                borderTop: `3px solid ${col.color}`,
                p: 2,
                height: '100%',
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1.5 }}>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: col.color }}>{col.title}</Typography>
                  <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>{col.sub}</Typography>
                </Box>
                <Typography variant="h4" sx={{ fontWeight: 800, color: col.color }}>{col.count}</Typography>
              </Stack>

              <Stack divider={<Box sx={{ borderBottom: `1px solid ${MC_COLORS.tvBorder}` }} />}>
                {col.items.slice(0, 3).map((item) => {
                  const st = TICKET_STATUS_META[item.status];
                  return (
                    <Box key={item.id} sx={{ py: 1.5 }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.4 }}>
                        <Typography sx={{ fontWeight: 800, fontSize: 14 }}>{item.id}</Typography>
                        <Box
                          sx={{
                            px: 1.1,
                            py: 0.2,
                            borderRadius: 99,
                            fontSize: 10.5,
                            fontWeight: 700,
                            border: `1px solid ${st.dotColor}`,
                            color: st.dotColor,
                          }}
                        >
                          {st.label}
                        </Box>
                      </Stack>
                      <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,0.85)', mb: 0.75 }}>
                        {item.issue}
                      </Typography>
                      <Stack direction="row" justifyContent="space-between" sx={{ fontSize: 11, color: 'rgba(255,255,255,0.55)' }}>
                        <span>{item.location}</span>
                        <span>ช่าง {item.technicianName}</span>
                        <Box component="span" sx={{ color: col.color, fontWeight: 700 }}>
                          {col.footerPrefix} {item.durationText}
                        </Box>
                      </Stack>
                    </Box>
                  );
                })}
              </Stack>

              <Typography sx={{ fontSize: 10.5, color: 'rgba(255,255,255,0.45)', mt: 1.25 }}>
                {paused ? 'หยุดเลื่อนชั่วคราว' : 'เลื่อนอัตโนมัติ'} · รายการ 1 จาก {col.count}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      <Stack direction="row" justifyContent="space-between" sx={{ mt: 1.5, fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>
        <span>อัปเดตล่าสุด {clock} น.</span>
        <span>อัปเดตทุก 15 วินาที</span>
      </Stack>
    </Box>
  );
}
