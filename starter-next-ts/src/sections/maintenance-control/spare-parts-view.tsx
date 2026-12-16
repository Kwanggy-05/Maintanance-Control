'use client';

import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import TableRow from '@mui/material/TableRow';
import Snackbar from '@mui/material/Snackbar';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';

import { Iconify } from 'src/components/iconify';

import { INITIAL_SPARE_PARTS, INITIAL_STOCK_MOVEMENTS } from './mock-data';
import { MC_COLORS, mcCardSx, mcPrimaryBtnSx } from './theme';
import { McPageShell } from './components/mc-shell';

// ----------------------------------------------------------------------

export function SparePartsView() {
  const [mode, setMode] = useState<'in' | 'add' | 'qr'>('in');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const filteredParts = useMemo(
    () =>
      INITIAL_SPARE_PARTS.filter((p) => {
        const q = search.trim().toLowerCase();
        return !q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || p.barcode.includes(q);
      }),
    [search]
  );

  return (
    <McPageShell
      title="คลังอะไหล่"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* 3 Mode cards matching 23.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          { key: 'in', title: 'สต๊อกรับเข้า', sub: 'ยิงบาร์โค้ดและเพิ่มยอดสินค้าเดิม', icon: 'solar:box-minimalistic-bold' as const },
          { key: 'add', title: 'เพิ่มสินค้าใหม่', sub: 'สร้างรหัสสินค้า บาร์โค้ด และรูปภาพ', icon: 'mingcute:add-line' as const },
          { key: 'qr', title: 'พิมพ์บาร์โค้ด / QR Code', sub: 'เลือกสินค้าและพิมพ์ฉลากติดสินค้า', icon: 'solar:printer-minimalistic-bold' as const },
        ].map((item) => {
          const active = mode === item.key;
          return (
            <Grid key={item.key} size={{ xs: 12, md: 4 }}>
              <Box
                onClick={() => setMode(item.key as 'in' | 'add' | 'qr')}
                sx={{
                  ...mcCardSx,
                  p: 2.25,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.75,
                  border: active ? `1.5px solid ${MC_COLORS.yellowPrimary}` : `1px solid ${MC_COLORS.cardBorder}`,
                  bgcolor: active ? '#fffdf5' : '#ffffff',
                }}
              >
                <Box
                  sx={{
                    width: 42,
                    height: 42,
                    borderRadius: '12px',
                    bgcolor: active ? MC_COLORS.yellowSoft : MC_COLORS.greenSoft,
                    color: active ? '#b47f00' : MC_COLORS.greenPrimary,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Iconify icon={item.icon} width={22} />
                </Box>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>{item.title}</Typography>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{item.sub}</Typography>
                </Box>
              </Box>
            </Grid>
          );
        })}
      </Grid>

      {/* 2-Column Receive cards matching 23.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Box sx={{ ...mcCardSx, p: 2.75, height: '100%' }}>
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.25 }}>
              <Box sx={{ width: 28, height: 28, borderRadius: '8px', bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>1</Box>
              <Box sx={{ px: 1.25, py: 0.25, borderRadius: 99, bgcolor: '#e9f3ed', color: MC_COLORS.greenText, fontSize: 11.5, fontWeight: 700 }}>
                รับเข้าแบบทีละชิ้น
              </Box>
            </Stack>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>ยิงบาร์โค้ด 1 ครั้ง = เพิ่ม 1 ชิ้น</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ยิงซ้ำได้ต่อเนื่อง ระบบจะบวกจำนวนเข้ารายการเดิมครั้งละ 1
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-end' }} sx={{ mt: 2 }}>
              <Box sx={{ flexGrow: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>บาร์โค้ดสินค้า</Typography>
                <TextField fullWidth size="small" placeholder="ยิงบาร์โค้ด แล้วกด Enter" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Box>
              <Button variant="contained" onClick={() => setToast('จำลองการรับเข้าสินค้า +1 ชิ้น')} sx={{ ...mcPrimaryBtnSx, height: 40, whiteSpace: 'nowrap' }}>
                + เพิ่ม 1 ชิ้น
              </Button>
            </Stack>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Box sx={{ ...mcCardSx, p: 2.75, height: '100%' }}>
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.25 }}>
              <Box sx={{ width: 28, height: 28, borderRadius: '8px', bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>2</Box>
              <Box sx={{ px: 1.25, py: 0.25, borderRadius: 99, bgcolor: '#e9f3ed', color: MC_COLORS.greenText, fontSize: 11.5, fontWeight: 700 }}>
                รับเข้าเป็นชุด
              </Box>
            </Stack>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>ยิงบาร์โค้ด 1 ครั้ง แล้วกรอกจำนวน</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              เหมาะสำหรับรับเข้าหลายชิ้นในครั้งเดียว
            </Typography>
            <Grid container spacing={1.25} alignItems="flex-end" sx={{ mt: 1 }}>
              <Grid size={{ xs: 12, sm: 5 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>บาร์โค้ดสินค้า</Typography>
                <TextField fullWidth size="small" placeholder="ยิงหรือกรอกบาร์โค้ด" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 6, sm: 2.5 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>จำนวนรับเข้า</Typography>
                <TextField fullWidth size="small" type="number" defaultValue={1} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 6, sm: 2.5 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>เลขที่เอกสาร</Typography>
                <TextField fullWidth size="small" placeholder="PO / GR" sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12, sm: 2 }}>
                <Button fullWidth variant="contained" onClick={() => setToast('จำลองการบันทึกรับเข้าเป็นชุด')} sx={{ ...mcPrimaryBtnSx, height: 40, px: 1 }}>
                  บันทึก
                </Button>
              </Grid>
            </Grid>
          </Box>
        </Grid>
      </Grid>

      {/* Current Stock Table matching 23.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden', mb: 2.5 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1.5} sx={{ p: 2.5 }}>
          <Box>
            <Box sx={{ display: 'inline-block', px: 1.25, py: 0.25, borderRadius: 99, bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontSize: 11, fontWeight: 700, mb: 0.75 }}>
              ข้อมูลอะไหล่คลัง
            </Box>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>สต๊อกคงเหลือในคลังพื้นห้องเทคนิค</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>ค้นหา แก้ไขราคา และบันทึกซ้ำในรหัสอะไหล่เดิมได้ทันที</Typography>
          </Box>
          <Button variant="contained" startIcon={<Iconify icon="mingcute:add-line" width={18} />} sx={mcPrimaryBtnSx}>
            เพิ่มสินค้าใหม่
          </Button>
        </Stack>

        <Stack direction="row" spacing={2} alignItems="center" sx={{ px: 2.5, pb: 2 }}>
          <TextField
            size="small"
            fullWidth
            placeholder="ค้นหาชื่อ รหัส หรือบาร์โค้ด"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#fbfcfb' } }}
          />
          <Typography variant="caption" sx={{ whiteSpace: 'nowrap', fontWeight: 700, color: MC_COLORS.textSecondary }}>
            ทั้งหมด {filteredParts.length} รายการ
          </Typography>
        </Stack>

        <TableContainer>
          <Table sx={{ minWidth: 820 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: '#f3f6f4' }}>
                {['ลำดับ', 'รหัส', 'ชื่ออะไหล่', 'หน่วยนับ', 'บาร์โค้ด', 'ต้นทุน/หน่วย', 'จุดสั่งซื้อ', 'คงเหลือ'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12.5 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredParts.map((p, idx) => (
                <TableRow key={p.id} hover>
                  <TableCell>{idx + 1}</TableCell>
                  <TableCell sx={{ fontWeight: 700, color: MC_COLORS.greenDark }}>{p.code}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{p.name}</TableCell>
                  <TableCell>{p.unit}</TableCell>
                  <TableCell>{p.barcode}</TableCell>
                  <TableCell>฿{p.costPerUnit.toLocaleString()}</TableCell>
                  <TableCell>{p.reorderPoint}</TableCell>
                  <TableCell>
                    <Box
                      sx={{
                        display: 'inline-block',
                        px: 1.5,
                        py: 0.3,
                        borderRadius: 99,
                        fontWeight: 800,
                        fontSize: 12,
                        bgcolor: p.stockQty <= p.reorderPoint ? '#fee2e2' : '#dcfce7',
                        color: p.stockQty <= p.reorderPoint ? '#b91c1c' : '#15803d',
                      }}
                    >
                      {p.stockQty}
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      {/* Stock Ledger matching 23.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Box sx={{ p: 2.5 }}>
          <Box sx={{ display: 'inline-block', px: 1.25, py: 0.25, borderRadius: 99, bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontSize: 11, fontWeight: 700, mb: 0.75 }}>
            STOCK LEDGER
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>ประวัติการเคลื่อนไหวสต๊อกล่าสุด</Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>รับเข้า เบิกใช้ และปรับยอด พร้อมผู้ดำเนินการและเอกสารอ้างอิง</Typography>
        </Box>

        <TableContainer>
          <Table sx={{ minWidth: 760 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: '#f3f6f4' }}>
                {['วันเวลา', 'รายการ', 'ประเภท', 'เปลี่ยนแปลง', 'คงเหลือ', 'เอกสารอ้างอิง', 'ผู้ดำเนินการ'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12.5 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {INITIAL_STOCK_MOVEMENTS.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>{m.timestamp}</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>{m.partName}</TableCell>
                  <TableCell>{m.type}</TableCell>
                  <TableCell sx={{ fontWeight: 800, color: m.change > 0 ? '#15803d' : '#c2410c' }}>
                    {m.change > 0 ? `+${m.change}` : m.change}
                  </TableCell>
                  <TableCell>{m.balance}</TableCell>
                  <TableCell>{m.refDoc}</TableCell>
                  <TableCell>{m.actor}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
