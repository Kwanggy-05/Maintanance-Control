'use client';

import type { BackupSummary } from './types';
import type { NasTokenItem } from './mock-data';
import type { McToastMessage } from './toast-message';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';

import { Iconify } from 'src/components/iconify';

import { useRunOnce } from './use-run-once';
import { toastError } from './toast-message';
import { McToast } from './components/mc-toast';
import { McPageShell } from './components/mc-shell';
import { mcCardSx, MC_COLORS, mcPrimaryBtnSx, mcOutlinedBtnSx } from './theme';
import { createNasToken, revokeNasToken, refreshNasTokens } from './api-client';

// ----------------------------------------------------------------------

const NAS_STEPS = [
  { num: 1, title: 'สร้าง Shared Folder', desc: 'สร้างโฟลเดอร์ /volume1/Backup/Maintenance-system' },
  { num: 2, title: 'ดาวน์โหลดสคริปต์', desc: 'บันทึกเป็น synology-maintenance-backup.sh บน NAS' },
  { num: 3, title: 'เปิด Task Scheduler', desc: 'Control Panel → Task Scheduler → Create → Scheduled Task → User-defined script' },
  { num: 4, title: 'กำหนดเวลา', desc: 'รันทุกวัน 02:00 ด้วยคำสั่ง /bin/sh /path/synology-maintenance-backup.sh' },
  { num: 5, title: 'ทดสอบกู้คืน', desc: 'ตรวจไฟล์ JSON รูปภาพ และ logs/backup.log อย่างน้อยทุก 3 เดือน' },
];

function formatBytes(bytes: number) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${Number.isInteger(value) ? value : value.toFixed(1)} ${units[index]}`;
}

export function BackupView({
  initialTokens,
  summary,
}: {
  initialTokens: NasTokenItem[];
  summary: BackupSummary;
}) {
  const router = useRouter();
  const [tokens, setTokens] = useState<NasTokenItem[]>(initialTokens);
  const [toast, setToast] = useState<McToastMessage | null>(null);
  const [newToken, setNewToken] = useState<{ name: string; plaintext: string } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const { running, runOnce } = useRunOnce(setToast);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const res = await fetch('/api/maintenance-control/backup/export', {
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || 'ดาวน์โหลด Backup ไม่สำเร็จ');
      }
      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') ?? '';
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] ?? 'maintenance-backup.json';
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setToast('ดาวน์โหลด Backup JSON เรียบร้อยแล้ว');
      router.refresh();
    } catch (err) {
      setToast(toastError(err instanceof Error ? err.message : 'ดาวน์โหลด Backup ไม่สำเร็จ'));
    } finally {
      setDownloading(false);
    }
  };

  const createToken = async () => {
    const res = await createNasToken(`Synology NAS #${tokens.length + 1}`);
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setTokens((prev) => [res.item, ...prev]);
    setNewToken({ name: res.item.name, plaintext: res.plaintextToken });
    setToast('สร้าง NAS Token เรียบร้อยแล้ว (แสดง Token ครั้งเดียว)');
    router.refresh();
  };

  const revokeToken = async (tokenId: string) => {
    const res = await revokeNasToken(tokenId);
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setTokens((prev) =>
      prev.map((item) => (item.id === tokenId ? { ...item, status: 'ยกเลิกแล้ว' } : item))
    );
    setToast('ยกเลิก NAS Token เรียบร้อยแล้ว');
    router.refresh();
  };

  const refreshTokens = async () => {
    const res = await refreshNasTokens();
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setTokens(res.items);
    setToast(`ตรวจสอบสถานะ Token เรียบร้อย (${res.items.length} รายการ)`);
    router.refresh();
  };

  const handleCreateToken = () => runOnce('create', createToken);
  const handleRevokeToken = (tokenId: string) => runOnce('revoke', () => revokeToken(tokenId));
  const handleRefreshTokens = () =>
    runOnce(
      'refresh',
      refreshTokens,
      'ตรวจสถานะ Token ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
    );

  const handleCopyNewToken = () => {
    if (!newToken) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(newToken.plaintext).catch(() => {});
    }
    setToast('คัดลอก Token แล้ว');
  };

  return (
    <McPageShell
      title="สำรองข้อมูลและ Synology NAS"
      subtitle="ดาวน์โหลดไฟล์สำรองข้อมูล และตั้งค่าให้ NAS ดึงข้อมูลอัตโนมัติ"
    >
      {/* 3 Summary Cards matching 26.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          {
            label: 'ฐานข้อมูลธุรกิจ',
            value: `${summary.tableCount} ตาราง`,
            sub: `รวม ${summary.totalRows.toLocaleString('th-TH')} รายการ · จ๊อบ อะไหล่ สต๊อก รายงาน และ Audit`,
          },
          {
            label: 'ไฟล์รูปในระบบ',
            value: `${summary.imageCount.toLocaleString('th-TH')} ไฟล์`,
            sub: formatBytes(summary.imageSizeBytes),
          },
          summary.lastBackup
            ? {
                label: 'สำรองล่าสุด',
                value: summary.lastBackup.finishedAt,
                sub: `${summary.lastBackup.mode === 'auto_pull' ? 'NAS อัตโนมัติ' : 'ดาวน์โหลดด้วยมือ'} · ${formatBytes(summary.lastBackup.sizeBytes)}`,
              }
            : {
                label: 'สำรองล่าสุด',
                value: 'ยังไม่มีประวัติ',
                sub: 'ยังไม่เคยสำรองข้อมูลสำเร็จ',
              },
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
            disabled={downloading}
            onClick={handleDownload}
            sx={{ ...mcPrimaryBtnSx, py: 1.2, whiteSpace: 'nowrap' }}
          >
            {downloading ? 'กำลังสำรองข้อมูล...' : 'ดาวน์โหลด Backup JSON'}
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
            disabled={running !== null}
            onClick={handleCreateToken}
            sx={{ ...mcPrimaryBtnSx, py: 1.15, whiteSpace: 'nowrap' }}
          >
            สร้าง NAS Token
          </Button>
        </Stack>

        <Grid container spacing={1.5}>
          {NAS_STEPS.map((s) => (
            <Grid key={s.num} size={{ xs: 12, sm: 6, lg: 2.4 }}>
              <Box sx={{ p: 2, borderRadius: '14px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: MC_COLORS.surfaceSoft, height: '100%' }}>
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
            disabled={running !== null}
            onClick={handleRefreshTokens}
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
                <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, display: 'block' }}>
                  {t.lastUsed}
                  {t.lastUsedIp ? ` · IP ${t.lastUsedIp}` : ''}
                </Typography>
                {t.revokedAt && (
                  <Typography variant="caption" sx={{ color: MC_COLORS.danger, display: 'block' }}>
                    ยกเลิกเมื่อ {t.revokedAt}
                  </Typography>
                )}
              </Box>
              <Button
                size="small"
                disabled={running !== null}
                onClick={() => handleRevokeToken(t.id)}
                sx={{
                  minHeight: 40,
                  color: t.status === 'ใช้งานอยู่' ? MC_COLORS.danger : MC_COLORS.textMuted,
                  fontWeight: 800,
                }}
              >
                {t.status === 'ใช้งานอยู่' ? 'ยกเลิก Token' : 'ยกเลิกแล้ว'}
              </Button>
            </Stack>
          ))}
        </Stack>
      </Box>

      <Dialog open={Boolean(newToken)} onClose={() => setNewToken(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>NAS Token ใหม่ (แสดงเพียงครั้งเดียว)</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            กรุณาคัดลอก Token นี้ไปตั้งค่าใน Synology NAS ทันที ระบบเก็บเฉพาะ hash และจะไม่แสดง Token ซ้ำอีก
          </Alert>
          <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
            ชื่อ Token: {newToken?.name}
          </Typography>
          <Box
            sx={{
              p: 1.5,
              borderRadius: '10px',
              border: `1px solid ${MC_COLORS.cardBorder}`,
              bgcolor: MC_COLORS.pageBg,
              fontFamily: 'monospace',
              fontSize: 12.5,
              wordBreak: 'break-all',
            }}
          >
            {newToken?.plaintext}
          </Box>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, display: 'block', mt: 1.5 }}>
            เรียกไฟล์สำรองจาก NAS ด้วย:
            <br />
            <code>GET /api/maintenance-control/nas/backup</code> พร้อม Header{' '}
            <code>Authorization: Bearer &lt;token&gt;</code>
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setNewToken(null)} sx={mcOutlinedBtnSx}>
            ปิด
          </Button>
          <Button variant="contained" onClick={handleCopyNewToken} sx={mcPrimaryBtnSx}>
            คัดลอก Token
          </Button>
        </DialogActions>
      </Dialog>

      <McToast message={toast} onClose={() => setToast(null)} />
    </McPageShell>
  );
}
