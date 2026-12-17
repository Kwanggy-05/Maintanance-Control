'use client';

import type { SparePartItem, StockMovement } from './mock-data';

import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Select from '@mui/material/Select';
import TableRow from '@mui/material/TableRow';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TableContainer from '@mui/material/TableContainer';

import { Iconify } from 'src/components/iconify';

import { McPageShell } from './components/mc-shell';
import { mcCardSx, MC_COLORS, mcPrimaryBtnSx, mcOutlinedBtnSx } from './theme';
import { createSparePart, receiveStockBatch, receiveStockByBarcode } from './actions';

// ----------------------------------------------------------------------

type CategoryOption = { id: string; code: string; name: string };

const EMPTY_PART_FORM = {
  code: '',
  barcode: '',
  name: '',
  unit: '',
  costPerUnit: '0',
  reorderPoint: '0',
  stockQty: '0',
  categoryId: '',
};

function PrintableLabel({
  part,
  onClose,
}: {
  part: SparePartItem | null;
  onClose: () => void;
}) {
  if (!part) return null;
  const value = part.barcode || part.code;
  const bars = Array.from(value).flatMap((ch, idx) => {
    const n = ch.charCodeAt(0) + idx * 7;
    return [1 + (n % 3), 1 + (Math.floor(n / 4) % 2), 1 + (Math.floor(n / 8) % 3)];
  });
  const totalBars = bars.reduce((a, b) => a + b, 0);

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 800 }}>ตัวอย่างฉลากบาร์โค้ด / QR Code</DialogTitle>
      <DialogContent>
        <Box
          id="mc-print-label"
          sx={{
            border: `1px solid ${MC_COLORS.cardBorder}`,
            borderRadius: '12px',
            p: 2,
            textAlign: 'center',
            bgcolor: '#ffffff',
          }}
        >
          <Typography sx={{ fontWeight: 800, mb: 0.5 }}>{part.name}</Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, display: 'block', mb: 1 }}>
            {part.code} · ราคา {part.costPerUnit.toLocaleString()} บาท
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
            <Box
              component="img"
              alt="QR Code"
              src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(
                `${part.code}|${value}`
              )}`}
              sx={{ width: 110, height: 110, border: '1px solid #eeeeee' }}
            />
            <Box sx={{ textAlign: 'left' }}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'stretch',
                  height: 52,
                  width: 190,
                  bgcolor: '#ffffff',
                  '& > span': { display: 'block', bgcolor: '#111111' },
                }}
              >
                {bars.map((w, i) => (
                  <span
                    key={i}
                    style={{
                      width: `${(w / totalBars) * 100}%`,
                      marginRight: i % 2 === 0 ? 0 : 0,
                      opacity: i % 2 === 0 ? 1 : 0,
                    }}
                  />
                ))}
              </Box>
              <Typography
                sx={{
                  fontSize: 11,
                  letterSpacing: 1.5,
                  fontFamily: 'monospace',
                  mt: 0.5,
                }}
              >
                {value}
              </Typography>
            </Box>
          </Box>
          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, display: 'block', mt: 1 }}>
            หน่วยนับ {part.unit}
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} sx={mcOutlinedBtnSx}>
          ปิด
        </Button>
        <Button
          variant="contained"
          startIcon={<Iconify icon="solar:printer-minimalistic-bold" width={18} />}
          onClick={() => window.print()}
          sx={mcPrimaryBtnSx}
        >
          พิมพ์
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function SparePartsView({
  initialParts,
  initialMovements,
  categories,
}: {
  initialParts: SparePartItem[];
  initialMovements: StockMovement[];
  categories: CategoryOption[];
}) {
  const [parts, setParts] = useState<SparePartItem[]>(initialParts);
  const [movements, setMovements] = useState<StockMovement[]>(initialMovements);
  const [mode, setMode] = useState<'in' | 'add' | 'qr'>('in');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [singleBarcode, setSingleBarcode] = useState('');
  const [batchBarcode, setBatchBarcode] = useState('');
  const [batchQty, setBatchQty] = useState('1');
  const [batchRefDoc, setBatchRefDoc] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [partForm, setPartForm] = useState({ ...EMPTY_PART_FORM });

  const [printPartId, setPrintPartId] = useState('');
  const [printPreviewPart, setPrintPreviewPart] = useState<SparePartItem | null>(null);

  const filteredParts = useMemo(
    () =>
      parts.filter((p) => {
        const q = search.trim().toLowerCase();
        return !q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || p.barcode.includes(q);
      }),
    [parts, search]
  );

  const applyPartUpdate = (part: SparePartItem, movement?: StockMovement | null) => {
    setParts((prev) => prev.map((p) => (p.id === part.id ? part : p)));
    if (movement) setMovements((prev) => [movement, ...prev]);
  };

  const handleReceiveOne = async () => {
    if (busy) return;
    if (!singleBarcode.trim()) {
      setToast('กรุณายิงหรือกรอกบาร์โค้ดสินค้า');
      return;
    }
    setBusy(true);
    const res = await receiveStockByBarcode(singleBarcode);
    setBusy(false);
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    applyPartUpdate(res.part, res.movement);
    setSingleBarcode('');
    setToast(`รับเข้า ${res.part.name} +1 (คงเหลือ ${res.part.stockQty})`);
  };

  const handleReceiveBatch = async () => {
    if (busy) return;
    const qty = Math.floor(Number(batchQty));
    if (!batchBarcode.trim()) {
      setToast('กรุณายิงหรือกรอกบาร์โค้ดสินค้า');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setToast('จำนวนรับเข้าต้องมากกว่า 0');
      return;
    }
    setBusy(true);
    const res = await receiveStockBatch({
      barcode: batchBarcode,
      qty,
      refDoc: batchRefDoc,
    });
    setBusy(false);
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    applyPartUpdate(res.part, res.movement);
    setBatchBarcode('');
    setBatchQty('1');
    setBatchRefDoc('');
    setToast(`รับเข้า ${res.part.name} จำนวน ${qty} (คงเหลือ ${res.part.stockQty})`);
  };

  const openAddDialog = () => {
    setPartForm({
      ...EMPTY_PART_FORM,
      categoryId: categories[0]?.id ?? '',
    });
    setAddError(null);
    setAddOpen(true);
    setMode('add');
  };

  const handleCreatePart = async () => {
    if (busy) return;
    if (!partForm.code.trim() || !partForm.name.trim() || !partForm.unit.trim()) {
      setAddError('กรุณากรอกรหัส ชื่อ และหน่วยนับ');
      return;
    }
    if (!partForm.categoryId) {
      setAddError('กรุณาเลือกหมวดอะไหล่');
      return;
    }
    setBusy(true);
    setAddError(null);
    const res = await createSparePart({
      code: partForm.code,
      barcode: partForm.barcode,
      name: partForm.name,
      unit: partForm.unit,
      costPerUnit: Number(partForm.costPerUnit),
      reorderPoint: Number(partForm.reorderPoint),
      stockQty: Number(partForm.stockQty),
      categoryId: partForm.categoryId,
    });
    setBusy(false);
    if (!res.ok) {
      setAddError(res.error);
      return;
    }
    setParts((prev) => [res.item, ...prev]);
    const createdMovement = res.movement;
    if (createdMovement) setMovements((prev) => [createdMovement, ...prev]);
    setAddOpen(false);
    setToast(`เพิ่มสินค้า ${res.item.code} เรียบร้อยแล้ว`);
  };

  const handlePrintLabel = () => {
    const part = parts.find((p) => p.id === printPartId);
    if (!part) {
      setToast('กรุณาเลือกสินค้าที่ต้องการพิมพ์ฉลาก');
      return;
    }
    setPrintPreviewPart(part);
  };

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
                onClick={() => {
                  if (item.key === 'add') {
                    openAddDialog();
                  } else {
                    setMode(item.key as 'in' | 'add' | 'qr');
                  }
                }}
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

      {mode === 'qr' && (
        <Box sx={{ ...mcCardSx, p: 2.5, mb: 2.5 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1.5 }}>
            เลือกสินค้าเพื่อพิมพ์ฉลากบาร์โค้ด / QR Code
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
            <Select
              size="small"
              displayEmpty
              value={printPartId}
              onChange={(e) => setPrintPartId(e.target.value)}
              sx={{ minWidth: 280, borderRadius: '10px' }}
            >
              <MenuItem value="">เลือกสินค้า</MenuItem>
              {parts.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </MenuItem>
              ))}
            </Select>
            <Button variant="contained" onClick={handlePrintLabel} sx={mcPrimaryBtnSx}>
              แสดงฉลาก / พิมพ์
            </Button>
          </Stack>
        </Box>
      )}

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
                <TextField
                  fullWidth
                  size="small"
                  placeholder="ยิงบาร์โค้ด แล้วกด Enter"
                  value={singleBarcode}
                  onChange={(e) => setSingleBarcode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleReceiveOne();
                    }
                  }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Box>
              <Button
                variant="contained"
                disabled={busy}
                onClick={handleReceiveOne}
                sx={{ ...mcPrimaryBtnSx, height: 40, whiteSpace: 'nowrap' }}
              >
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
                <TextField
                  fullWidth
                  size="small"
                  placeholder="ยิงหรือกรอกบาร์โค้ด"
                  value={batchBarcode}
                  onChange={(e) => setBatchBarcode(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2.5 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>จำนวนรับเข้า</Typography>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  value={batchQty}
                  onChange={(e) => setBatchQty(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2.5 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>เลขที่เอกสาร</Typography>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="PO / GR"
                  value={batchRefDoc}
                  onChange={(e) => setBatchRefDoc(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 2 }}>
                <Button
                  fullWidth
                  variant="contained"
                  disabled={busy}
                  onClick={handleReceiveBatch}
                  sx={{ ...mcPrimaryBtnSx, height: 40, px: 1 }}
                >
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
          <Button
            variant="contained"
            startIcon={<Iconify icon="mingcute:add-line" width={18} />}
            onClick={openAddDialog}
            sx={mcPrimaryBtnSx}
          >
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
              {movements.map((m) => (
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

      {/* Add new spare part dialog */}
      <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>เพิ่มสินค้าใหม่</DialogTitle>
        <DialogContent>
          {addError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {addError}
            </Alert>
          )}
          <Grid container spacing={1.5} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>รหัสอะไหล่</Typography>
              <TextField
                fullWidth
                size="small"
                value={partForm.code}
                onChange={(e) => setPartForm((p) => ({ ...p, code: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>บาร์โค้ด</Typography>
              <TextField
                fullWidth
                size="small"
                value={partForm.barcode}
                onChange={(e) => setPartForm((p) => ({ ...p, barcode: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่ออะไหล่</Typography>
              <TextField
                fullWidth
                size="small"
                value={partForm.name}
                onChange={(e) => setPartForm((p) => ({ ...p, name: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>หมวดอะไหล่</Typography>
              <Select
                fullWidth
                size="small"
                value={partForm.categoryId}
                onChange={(e) => setPartForm((p) => ({ ...p, categoryId: e.target.value }))}
                sx={{ borderRadius: '10px' }}
              >
                {categories.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.name}
                  </MenuItem>
                ))}
              </Select>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>หน่วยนับ</Typography>
              <TextField
                fullWidth
                size="small"
                placeholder="เช่น ตัว / ชิ้น / เมตร"
                value={partForm.unit}
                onChange={(e) => setPartForm((p) => ({ ...p, unit: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ต้นทุน/หน่วย</Typography>
              <TextField
                fullWidth
                size="small"
                type="number"
                value={partForm.costPerUnit}
                onChange={(e) => setPartForm((p) => ({ ...p, costPerUnit: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>จุดสั่งซื้อ</Typography>
              <TextField
                fullWidth
                size="small"
                type="number"
                value={partForm.reorderPoint}
                onChange={(e) => setPartForm((p) => ({ ...p, reorderPoint: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ยอดตั้งต้น</Typography>
              <TextField
                fullWidth
                size="small"
                type="number"
                value={partForm.stockQty}
                onChange={(e) => setPartForm((p) => ({ ...p, stockQty: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setAddOpen(false)} sx={mcOutlinedBtnSx}>
            ยกเลิก
          </Button>
          <Button variant="contained" onClick={handleCreatePart} disabled={busy} sx={mcPrimaryBtnSx}>
            {busy ? 'กำลังบันทึก...' : 'บันทึกสินค้า'}
          </Button>
        </DialogActions>
      </Dialog>

      <PrintableLabel part={printPreviewPart} onClose={() => setPrintPreviewPart(null)} />

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
