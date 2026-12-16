'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { CURRENT_USER } from './mock-data';
import { MC_COLORS, mcCardSx, mcDarkBtnSx, mcOutlinedBtnSx, mcPrimaryBtnSx } from './theme';
import { McPageShell } from './components/mc-shell';

// ----------------------------------------------------------------------

export function BranchIssueView() {
  const [issueMode, setIssueMode] = useState<'branch' | 'loan' | 'assembly'>('branch');
  const [returnTab, setReturnTab] = useState<'return' | 'receive' | 'cancel'>('return');
  const [reportTab, setReportTab] = useState<'stock' | 'in' | 'out' | 'move'>('stock');
  const [reportPeriod, setReportPeriod] = useState('monthly');
  const [dateFrom, setDateFrom] = useState('2026-12-01');
  const [dateTo, setDateTo] = useState('2026-12-16');
  const [toast, setToast] = useState<string | null>(null);

  return (
    <McPageShell
      title="สต๊อกเบิกจ่ายสาขา"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* Main Form Card matching 22.png */}
      <Box sx={{ ...mcCardSx, p: 3, mb: 2.5 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1.5} sx={{ mb: 2.5 }}>
          <Box>
            <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.08em' }}>
              STOCK ISSUE · LOAN · ASSEMBLY
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.25 }}>
              เบิกอะไหล่และควบคุมการคืน
            </Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              เลือกรูปแบบการเบิก ระบบจะตัดสต๊อกและติดตามเอกสารรอคืนหรือรับสินค้าประกอบ
            </Typography>
          </Box>
          <Box
            sx={{
              px: 2,
              py: 0.9,
              borderRadius: 99,
              bgcolor: MC_COLORS.greenDark,
              color: '#ffffff',
              fontSize: 13,
              fontWeight: 800,
              whiteSpace: 'nowrap',
            }}
          >
            0 รายการ · 0.00 บาท
          </Box>
        </Stack>

        {/* 3 Mode selector cards */}
        <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
          {[
            { key: 'branch', title: 'จ่ายสาขา', sub: 'ตัดออกถาวร' },
            { key: 'loan', title: 'ยืมไปทดสอบ', sub: 'คืนด้วยเลขที่ใบเบิก' },
            { key: 'assembly', title: 'นำไปประกอบสินค้า', sub: 'ตัดสต๊อกส่วนประกอบทันที · รับกลับเป็นสินค้าชุดใหม่' },
          ].map((m) => {
            const active = issueMode === m.key;
            return (
              <Grid key={m.key} size={{ xs: 12, md: 4 }}>
                <Box
                  onClick={() => setIssueMode(m.key as 'branch' | 'loan' | 'assembly')}
                  sx={{
                    p: 2,
                    borderRadius: '14px',
                    cursor: 'pointer',
                    bgcolor: active ? '#f0f8f3' : '#ffffff',
                    border: active ? `1.5px solid ${MC_COLORS.yellowPrimary}` : `1px solid ${MC_COLORS.cardBorder}`,
                  }}
                >
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{m.title}</Typography>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{m.sub}</Typography>
                </Box>
              </Grid>
            );
          })}
        </Grid>

        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>สาขาต้นทาง</Typography>
            <TextField fullWidth size="small" value="ศูนย์กระจายสินค้า (สาขาจำลอง)" InputProps={{ readOnly: true }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#f6f8f6' } }} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>สาขาปลายทาง</Typography>
            <TextField fullWidth size="small" placeholder="พิมพ์ค้นหา หรือเลือกสาขาปลายทาง" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ที่อยู่สาขาต้นทาง</Typography>
            <TextField fullWidth size="small" value="เลขที่ 999 หมู่ 1 ตำบลตัวอย่าง อำเภอเมือง จังหวัดพระนครศรีอยุธยา (ข้อมูลจำลอง)" InputProps={{ readOnly: true }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#f6f8f6' } }} />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ยิงบาร์โค้ด หรือค้นหาชื่อ/รหัสอะไหล่</Typography>
            <TextField fullWidth size="small" placeholder="สแกนบาร์โค้ด หรือพิมพ์ชื่อสินค้า" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Grid>
        </Grid>

        <Box sx={{ py: 3, mb: 2.5, textAlign: 'center', borderRadius: '12px', bgcolor: '#f8faf9', border: `1px dashed ${MC_COLORS.cardBorder}`, color: MC_COLORS.textMuted, fontSize: 13 }}>
          ยังไม่มีรายการ — สแกนหรือค้นหาอะไหล่ด้านบน
        </Box>

        {/* Evidence photo box */}
        <Box sx={{ p: 2, mb: 2.5, borderRadius: '14px', bgcolor: '#f8fbf9', border: `1px solid ${MC_COLORS.greenBorder}` }}>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, md: 3.5 }}>
              <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText }}>หลักฐานการส่งออก</Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>วันที่นำสินค้าออกและรูปตรวจนับ</Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                ถ่ายให้เห็นรายการและจำนวนสินค้าในภาพ ระบบจะประทับวัน-เวลาและเลขขนาดไฟล์อัตโนมัติ
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>วันที่และเวลานำสินค้าออก</Typography>
              <TextField fullWidth size="small" type="datetime-local" defaultValue="2026-12-15T22:58" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#ffffff' } }} />
            </Grid>
            <Grid size={{ xs: 12, md: 5.5 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                <Button fullWidth variant="contained" startIcon={<Iconify icon="solar:camera-add-bold" width={18} />} onClick={() => setToast('จำลองการเปิดกล้องถ่ายรูป')} sx={mcDarkBtnSx}>
                  เปิดกล้องถ่ายรูป
                </Button>
                <Button fullWidth variant="outlined" startIcon={<Iconify icon="solar:gallery-add-bold" width={18} />} onClick={() => setToast('จำลองการเลือกรูปจากเครื่อง')} sx={mcOutlinedBtnSx}>
                  เลือกจากเครื่อง
                </Button>
              </Stack>
              <Stack direction="row" justifyContent="space-between" sx={{ mt: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.greenText }}>รูปที่แนบแล้ว 0 รูป</Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>เพิ่มได้ต่อเนื่องไม่จำกัดจำนวน · ต้องมีอย่างน้อย 1 รูป</Typography>
              </Stack>
            </Grid>
          </Grid>
        </Box>

        {/* People & Remarks */}
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่อผู้คีย์เบิก</Typography>
            <TextField fullWidth size="small" value={CURRENT_USER.name} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่อผู้จัดส่งออก</Typography>
            <TextField fullWidth size="small" placeholder="ชื่อ-นามสกุล" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่อผู้รับสินค้าปลายทาง</Typography>
            <TextField fullWidth size="small" placeholder="ชื่อ-นามสกุล" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>หมายเหตุ</Typography>
            <TextField fullWidth multiline rows={2} placeholder="เลขอ้างอิง รถขนส่ง หรือรายละเอียดเพิ่มเติม" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Grid>
        </Grid>

        {/* 3 Signature boxes */}
        <Grid container spacing={2} sx={{ mb: 2.5 }}>
          {['ลายเซ็นผู้คีย์โอนออก (ไม่บังคับ)', 'ลายเซ็นผู้จัดส่งออก (ไม่บังคับ)', 'ลายเซ็นผู้รับสินค้าปลายทาง (ไม่บังคับ)'].map((sig) => (
            <Grid key={sig} size={{ xs: 12, md: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>{sig}</Typography>
              <Box sx={{ height: 96, borderRadius: '12px', border: `1px dashed ${MC_COLORS.cardBorder}`, bgcolor: '#fcfdfc' }} />
              <Button size="small" variant="outlined" sx={{ ...mcOutlinedBtnSx, mt: 1, py: 0.4, px: 1.5, fontSize: 12 }}>
                ล้างลายเซ็น
              </Button>
            </Grid>
          ))}
        </Grid>

        <Stack direction="row" justifyContent="flex-end">
          <Button variant="contained" onClick={() => setToast('จำลองการยืนยันเบิกจ่ายและตัดสต๊อก')} sx={mcPrimaryBtnSx}>
            ยืนยันเบิกจ่ายและตัดสต๊อก
          </Button>
        </Stack>
      </Box>

      {/* Dark Green Return Tabs matching 22.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden', mb: 2.5 }}>
        <Stack direction="row" sx={{ bgcolor: '#f3f6f4' }}>
          {[
            { key: 'return', label: 'คืนของยืมทดสอบ' },
            { key: 'receive', label: 'รับสินค้าชุดหลังประกอบ' },
            { key: 'cancel', label: 'ยกเลิกใบเบิก' },
          ].map((t) => {
            const active = returnTab === t.key;
            return (
              <Box
                key={t.key}
                onClick={() => setReturnTab(t.key as 'return' | 'receive' | 'cancel')}
                sx={{
                  flex: 1,
                  textAlign: 'center',
                  py: 1.4,
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer',
                  bgcolor: active ? MC_COLORS.greenDark : 'transparent',
                  color: active ? '#ffffff' : MC_COLORS.textSecondary,
                }}
              >
                {t.label}
              </Box>
            );
          })}
        </Stack>
        <Box sx={{ p: 2.5 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, md: 6 }}>
              <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText }}>RETURN TO STOCK</Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>คืนสินค้าเข้าคลังด้วยเลขที่ใบเบิก</Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>รองรับการคืนบางส่วนและคืนเพิ่มภายหลังจนกว่าจะครบ</Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>เลขที่เอกสาร</Typography>
              <TextField fullWidth size="small" placeholder="เช่น BI-261201-0012-AB12" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
            </Grid>
          </Grid>
        </Box>
      </Box>

      {/* Inventory Report Card matching 22.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden', mb: 2.5 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2.5 }}>
          <Box>
            <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText }}>INVENTORY REPORT</Typography>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>รายงานสต๊อกสินค้า</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>ตรวจสอบยอดคงเหลือ รับเข้า จ่ายออก และความเคลื่อนไหวตามช่วงเวลา</Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" sx={mcOutlinedBtnSx}>ส่งออก CSV</Button>
            <Button size="small" variant="contained" sx={mcPrimaryBtnSx}>พิมพ์ / PDF</Button>
          </Stack>
        </Stack>

        <Stack direction="row" sx={{ bgcolor: '#f3f6f4' }}>
          {[
            { key: 'stock', label: 'สต๊อกคงเหลือ' },
            { key: 'in', label: 'รับเข้า' },
            { key: 'out', label: 'จ่ายออก' },
            { key: 'move', label: 'ความเคลื่อนไหว' },
          ].map((tab) => {
            const active = reportTab === tab.key;
            return (
              <Box
                key={tab.key}
                onClick={() => setReportTab(tab.key as 'stock' | 'in' | 'out' | 'move')}
                sx={{
                  flex: 1,
                  textAlign: 'center',
                  py: 1.3,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                  bgcolor: active ? MC_COLORS.greenDark : 'transparent',
                  color: active ? '#ffffff' : MC_COLORS.textSecondary,
                }}
              >
                {tab.label}
              </Box>
            );
          })}
        </Stack>

        <Box sx={{ p: 2.5 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }} sx={{ mb: 2 }}>
            <Select
              size="small"
              value={reportPeriod}
              onChange={(e) => setReportPeriod(e.target.value)}
              sx={{ minWidth: 150, borderRadius: '10px' }}
            >
              <MenuItem value="day">รายวัน</MenuItem>
              <MenuItem value="monthly">รายเดือน</MenuItem>
              <MenuItem value="years">รายปี</MenuItem>
              <MenuItem value="custom">กำหนดช่วงวันที่</MenuItem>
            </Select>
            {reportPeriod === 'custom' ? (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ sm: 'center' }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.textSecondary }}>
                    จาก
                  </Typography>
                  <TextField
                    size="small"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', fontWeight: 700 } }}
                  />
                </Stack>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.textSecondary }}>
                    ถึง
                  </Typography>
                  <TextField
                    size="small"
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', fontWeight: 700 } }}
                  />
                </Stack>
              </Stack>
            ) : (
              <TextField size="small" type="month" defaultValue="2026-12" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
            )}
            <TextField size="small" fullWidth placeholder="ค้นหารหัส บาร์โค้ด หรือชื่อสินค้า" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Stack>

          <Grid container spacing={1.5}>
            {[
              { label: 'สินค้าในคลัง', value: '5', unit: 'SKU' },
              { label: 'จำนวนคงเหลือรวม', value: '53', unit: 'หน่วย' },
              { label: 'รับเข้าในช่วง', value: '10', unit: 'หน่วย' },
              { label: 'จ่ายออกในช่วง', value: '3', unit: 'หน่วย' },
              { label: 'มูลค่าสต๊อกปัจจุบัน', value: '48,510.00', unit: 'บาท' },
            ].map((k) => (
              <Grid key={k.label} size={{ xs: 6, md: 2.4 }}>
                <Box sx={{ p: 1.75, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#fcfdfc' }}>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{k.label}</Typography>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{k.value}</Typography>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{k.unit}</Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Box>
      </Box>

      {/* Historical document search */}
      <Box sx={{ ...mcCardSx, p: 2.5 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, md: 7 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>ค้นหาเอกสารโอนออกย้อนหลัง</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ค้นหาจากเลขเอกสาร สาขา ชื่อผู้เกี่ยวข้อง รหัสสินค้า บาร์โค้ด หรือชื่อสินค้า แล้วสั่งพิมพ์เป็น PDF ได้ทันที
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ค้นหาเอกสาร</Typography>
            <TextField fullWidth size="small" placeholder="เช่น BI-..., ชื่อสาขา หรือรหัสสินค้า" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Grid>
        </Grid>
        <Box sx={{ py: 3, mt: 2, textAlign: 'center', color: MC_COLORS.textMuted, bgcolor: '#f8faf9', borderRadius: '12px' }}>
          ยังไม่มีประวัติการเบิกอะไหล่
        </Box>
      </Box>

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
