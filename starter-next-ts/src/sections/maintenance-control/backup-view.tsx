'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { INITIAL_NAS_TOKENS, type NasTokenItem } from './mock-data';
import { MC_COLORS, mcCardSx, mcOutlinedBtnSx, mcPrimaryBtnSx } from './theme';
import { McPageShell } from './components/mc-shell';

// ----------------------------------------------------------------------

const NAS_STEPS = [
  { num: 1, title: 'สร้าง Shared Folder', desc: 'สร้างโฟลเดอร์ /volume1/Backup/Maintenance-system' },
  { num: 2, title: 'ดาวน์โหลดสคริปต์', desc: 'บันทึกเป็น synology-maintenance-backup.sh บน NAS' },
  { num: 3, title: 'เปิด Task Scheduler', desc: 'Control Panel → Task Scheduler → Create → Scheduled Task → User-defined script' },
  { num: 4, title: 'กำหนดเวลา', desc: 'รันทุกวัน 02:00 ด้วยคำสั่ง /bin/sh /path/synology-maintenance-backup.sh' },
  { num: 5, title: 'ทดสอบกู้คืน', desc: 'ตรวจไฟล์ JSON รูปภาพ และ logs/backup.log อย่างน้อยทุก 3 เดือน' },
];

export function BackupView() {
  const [tokens, setTokens] = useState<NasTokenItem[]>(INITIAL_NAS_TOKENS);
  const [toast, setToast] = useState<string | null>(null);

  const handleCreateToken = () => {
    const newToken: NasTokenItem = {
      id: `TK-${tokens.length + 1}`,
      name: `Synology NAS #${tokens.length + 1}`,
      maskedToken: `nas_mock${Math.floor(1000 + Math.random() * 9000)}••••••••`,
      createdAt: '15/12/2569 23:10:00',
      lastUsed: 'ยังไม่เคยใช้งาน',
      status: 'ใช้งานอยู่',
    };
    setTokens((prev) => [newToken, ...prev]);
    setToast('สร้าง NAS Token จำลองเรียบร้อยแล้ว');
  };

  return (
    <McPageShell
      title="สำรองข้อมูลและ Synology NAS"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* 3 Summary Cards matching 26.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          { label: 'ฐานข้อมูลธุรกิจ', value: 'ครบทุกตาราง', sub: 'จ๊อบ อะไหล่ สต๊อก รายงาน และ Audit' },
          { label: 'ไฟล์รูปในระบบ', value: '0', sub: '0 B' },
          { label: 'รอบสำรองแนะนำ', value: 'ทุกวัน 02:00', sub: 'เก็บย้อนหลังอัตโนมัติ 30 วัน' },
        ].map((k) => (
          <Grid key={k.label} size={{ xs: 12, md: 4 }}>
            <Box sx={{ ...mcCardSx, p: 2.75 }}>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 600 }}>{k.label}</Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, color: MC_COLORS.greenDark, my: 0.5 }}>{k.value}</Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{k.sub}</Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      {/* Manual Backup Card matching 26.png */}
      <Box sx={{ ...mcCardSx, p: 3, mb: 2.5 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2}>
          <Box>
            <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.06em' }}>
              MANUAL BACKUP
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.25 }}>ดาวน์โหลดชุดข้อมูลทันที</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ไฟล์ JSON รวมข้อมูลธุรกิจทั้งหมดและรายการรูป โดยไม่รวมรหัสผ่าน Session หรือ NAS Token
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<Iconify icon="solar:download-bold" width={18} />}
            onClick={() => setToast('จำลองการดาวน์โหลดไฟล์ Backup JSON')}
            sx={{ ...mcPrimaryBtnSx, py: 1.2, whiteSpace: 'nowrap' }}
          >
            ดาวน์โหลด Backup JSON
          </Button>
        </Stack>
      </Box>

      {/* Synology NAS Auto Pull Card matching 26.png */}
      <Box sx={{ ...mcCardSx, p: 3, mb: 2.5 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2} sx={{ mb: 2.5 }}>
          <Box>
            <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.06em' }}>
              SYNOLOGY NAS · AUTOMATIC PULL
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.25 }}>ตั้งค่าสำรองข้อมูลอัตโนมัติ</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              NAS เป็นฝ่ายดึงข้อมูลผ่าน HTTPS จึงไม่ต้องเปิด Port จากอินเทอร์เน็ตเข้า NAS
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<Iconify icon="mingcute:add-line" width={18} />}
            onClick={handleCreateToken}
            sx={{ ...mcPrimaryBtnSx, py: 1.15, whiteSpace: 'nowrap' }}
          >
            สร้าง NAS Token
          </Button>
        </Stack>

        <Grid container spacing={1.5}>
          {NAS_STEPS.map((s) => (
            <Grid key={s.num} size={{ xs: 12, sm: 6, lg: 2.4 }}>
              <Box sx={{ p: 2, borderRadius: '14px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#fcfdfc', height: '100%' }}>
                <Box
                  sx={{
                    width: 24,
                    height: 24,
                    borderRadius: '7px',
                    bgcolor: MC_COLORS.greenSoft,
                    color: MC_COLORS.greenText,
                    fontSize: 12,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mb: 1.25,
                  }}
                >
                  {s.num}
                </Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>{s.title}</Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, display: 'block', lineHeight: 1.5 }}>
                  {s.desc}
                </Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Box>

      {/* Created Tokens Card matching 26.png */}
      <Box sx={{ ...mcCardSx, p: 3 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>NAS Token ที่สร้างไว้</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              Token ใช้ได้เฉพาะอ่านข้อมูลสำรอง ไม่สามารถแก้ไขจ๊อบหรือสต๊อก
            </Typography>
          </Box>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="solar:restart-bold" width={16} />}
            onClick={() => setToast('ตรวจสอบสถานะ Token เรียบร้อย')}
            sx={mcOutlinedBtnSx}
          >
            ตรวจสถานะ
          </Button>
        </Stack>

        <Stack divider={<Box sx={{ borderBottom: `1px solid ${MC_COLORS.cardBorder}` }} />}>
          {tokens.map((t) => (
            <Stack
              key={t.id}
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ sm: 'center' }}
              spacing={1.5}
              sx={{ py: 2 }}
            >
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>{t.name}</Typography>
                <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary, fontFamily: 'monospace' }}>
                  {t.maskedToken}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, display: 'block' }}>
                  สร้าง {t.createdAt}
                </Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                  {t.lastUsed}
                </Typography>
              </Box>
              <Button
                size="small"
                onClick={() =>
                  setTokens((prev) =>
                    prev.map((item) =>
                      item.id === t.id ? { ...item, status: 'ยกเลิกแล้ว' } : item
                    )
                  )
                }
                sx={{
                  color: t.status === 'ใช้งานอยู่' ? '#b91c1c' : MC_COLORS.textMuted,
                  fontWeight: 800,
                }}
              >
                {t.status === 'ใช้งานอยู่' ? 'ยกเลิก Token' : 'ยกเลิกแล้ว'}
              </Button>
            </Stack>
          ))}
        </Stack>
      </Box>

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
