'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { SparePartItem, StockMovement } from './mock-data';

import { useRouter } from 'next/navigation';
import { useRef, useMemo, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import { DataGrid } from '@mui/x-data-grid';
import Checkbox from '@mui/material/Checkbox';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';

import { Iconify } from 'src/components/iconify';

import { McPageShell } from './components/mc-shell';
import { SparePartPrintPanel } from './spare-part-print-panel';
import { ImagePreviewDialog } from './components/image-preview';
import { BarcodeScanButton } from './components/barcode-scan-button';
import { StockPartDetailDialog } from './components/stock-part-detail-dialog';
import { BranchTransferDetailDialog } from './components/branch-transfer-detail-dialog';
import {
  createSparePart,
  updateSparePart,
  receiveStockBatch,
} from './api-client';
import {
  calculatePartCost,
  type SparePartPriceMode,
  DEFAULT_STORAGE_LOCATION,
} from './spare-part-pricing';
import {
  mcCardSx,
  MC_COLORS,
  mcDataGridSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  mcDataGridLocaleText,
} from './theme';
import { PhoneIcon, PhonePill, PhoneEmpty, PhonePager, QtyStepper, isLowStock, stockLevel, PhoneSearch, PhoneSegments } from './components/phone-parts';

// ----------------------------------------------------------------------

type SparePartForm = {
  code: string;
  barcode: string;
  erpMaterialCode: string;
  name: string;
  unit: string;
  costInput: string;
  priceMode: SparePartPriceMode;
  vatRate: string;
  reorderPoint: string;
  stockQty: string;
  supplierName: string;
  storageLocation: string;
  isExternalPurchase: boolean;
};

const EMPTY_PART_FORM: SparePartForm = {
  code: '',
  barcode: '',
  erpMaterialCode: '',
  name: '',
  unit: '',
  costInput: '0.00',
  priceMode: 'excl',
  vatRate: '',
  reorderPoint: '5',
  stockQty: '0',
  supplierName: '',
  storageLocation: DEFAULT_STORAGE_LOCATION,
  isExternalPurchase: false,
};

const INPUT_SX = { '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#f8faf9' } };

const CARDS_PER_PAGE = 10;
const MOVES_PER_PAGE = 5;

const phoneLabelSx = { display: 'block', mb: 0.75, fontSize: 13, fontWeight: 700 };

const SPARE_PART_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function formatMoney(value: number) {
  return value.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

async function compressImageFile(file: File): Promise<File> {
  if (typeof document === 'undefined') return file;
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode failed'));
      el.src = objectUrl;
    });
    const maxSide = 1200;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.82)
    );
    if (!blob) return file;
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'part-image';
    return new File([blob], `${baseName}.webp`, { type: 'image/webp', lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function SparePartsView({
  initialParts,
  initialMovements,
}: {
  initialParts: SparePartItem[];
  initialMovements: StockMovement[];
}) {
  const router = useRouter();
  const [parts, setParts] = useState<SparePartItem[]>(initialParts);
  const [movements, setMovements] = useState<StockMovement[]>(initialMovements);
  const [mode, setMode] = useState<'in' | 'add' | 'edit' | 'qr'>('in');
  const [editingPart, setEditingPart] = useState<SparePartItem | null>(null);
  const [selectedPart, setSelectedPart] = useState<SparePartItem | null>(null);
  const [selectedDocNo, setSelectedDocNo] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [batchBarcode, setBatchBarcode] = useState('');
  const [batchQty, setBatchQty] = useState('1');
  const [batchRefDoc, setBatchRefDoc] = useState('');

  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [onlyLow, setOnlyLow] = useState(false);
  const [cardPage, setCardPage] = useState(0);
  const [movePage, setMovePage] = useState(0);
  const receiveRef = useRef<HTMLDivElement>(null);

  const [addError, setAddError] = useState<string | null>(null);
  const [partForm, setPartForm] = useState<SparePartForm>({ ...EMPTY_PART_FORM });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [imageLightboxOpen, setImageLightboxOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    },
    [imagePreview]
  );

  const filteredParts = useMemo(
    () =>
      parts.filter((p) => {
        const q = search.trim().toLowerCase();
        return (
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.barcode.includes(q)
        );
      }),
    [parts, search]
  );

  const costPreview = useMemo(() => {
    const costInput = Number(partForm.costInput);
    if (partForm.costInput.trim() === '' || !Number.isFinite(costInput) || costInput < 0)
      return null;
    const rawVat = partForm.vatRate.trim();
    const parsedVat = rawVat === '' ? null : Number(rawVat);
    const vatRate =
      parsedVat !== null && Number.isFinite(parsedVat) && parsedVat >= 0 && parsedVat <= 100
        ? parsedVat
        : null;
    return calculatePartCost({ costInput, priceMode: partForm.priceMode, vatRate });
  }, [partForm.costInput, partForm.priceMode, partForm.vatRate]);

  const applyPartUpdate = (part: SparePartItem, movement?: StockMovement | null) => {
    setParts((prev) => prev.map((p) => (p.id === part.id ? part : p)));
    if (movement) setMovements((prev) => [movement, ...prev]);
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
    router.refresh();
  };

  const resetAddForm = () => {
    setPartForm({ ...EMPTY_PART_FORM });
    setAddError(null);
    setImageFile(null);
    setImagePreview('');
    setImageLightboxOpen(false);
    setEditingPart(null);
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const openAddForm = () => {
    resetAddForm();
    setMode('add');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditForm = (part: SparePartItem) => {
    resetAddForm();
    setEditingPart(part);
    setPartForm({
      code: part.code,
      barcode: part.barcode,
      erpMaterialCode: part.erpMaterialCode ?? '',
      name: part.name,
      unit: part.unit,
      costInput: String(part.priceMode === 'incl' ? (part.costInclVat ?? part.costPerUnit) : part.costPerUnit),
      priceMode: part.priceMode ?? 'excl',
      vatRate: part.vatRate === null || part.vatRate === undefined ? '' : String(part.vatRate),
      reorderPoint: String(part.reorderPoint),
      stockQty: String(part.stockQty),
      supplierName: part.supplierName ?? '',
      storageLocation: part.storageLocation ?? DEFAULT_STORAGE_LOCATION,
      isExternalPurchase: part.isExternalPurchase ?? false,
    });
    setImagePreview(part.imageUrl ?? '');
    setMode('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleImagePicked = (file: File | null | undefined) => {
    if (!file) return;
    if (!SPARE_PART_IMAGE_TYPES.includes(file.type)) {
      setAddError('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setAddError('ไฟล์รูปภาพต้องมีขนาดไม่เกิน 10 MB');
      return;
    }
    setAddError(null);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview('');
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleSavePart = async () => {
    if (busy || (mode === 'edit' && !editingPart)) return;
    const editing = mode === 'edit' ? editingPart : null;
    const name = partForm.name.trim();
    const unit = partForm.unit.trim();
    if (!name || !unit) {
      setAddError('กรุณากรอกชื่ออะไหล่และหน่วยนับ');
      return;
    }
    if (editing && !partForm.code.trim()) {
      setAddError('กรุณากรอกรหัสอะไหล่');
      return;
    }
    const costInput = Number(partForm.costInput);
    if (partForm.costInput.trim() === '' || !Number.isFinite(costInput) || costInput < 0) {
      setAddError('ราคาต้นทุนต่อหน่วยไม่ถูกต้อง');
      return;
    }
    let vatRate: number | null = null;
    if (partForm.vatRate.trim() !== '') {
      vatRate = Number(partForm.vatRate);
      if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
        setAddError('VAT ต้องอยู่ระหว่าง 0 ถึง 100');
        return;
      }
    }
    const reorderPoint = Math.floor(Number(partForm.reorderPoint));
    const stockQty = Math.floor(Number(partForm.stockQty));
    if (!Number.isFinite(reorderPoint) || reorderPoint < 0) {
      setAddError('เกณฑ์แจ้งเตือนสต๊อกต่ำไม่ถูกต้อง');
      return;
    }
    if (!editing && (!Number.isFinite(stockQty) || stockQty < 0)) {
      setAddError('ยอดตั้งต้นไม่ถูกต้อง');
      return;
    }

    setBusy(true);
    setAddError(null);
    try {
      const uploadFile = imageFile ? await compressImageFile(imageFile) : null;
      const payload = {
        code: partForm.code,
        barcode: partForm.barcode,
        erpMaterialCode: partForm.erpMaterialCode,
        name,
        unit,
        costInput,
        priceMode: partForm.priceMode,
        vatRate,
        reorderPoint,
        supplierName: partForm.supplierName,
        storageLocation: partForm.storageLocation,
        isExternalPurchase: partForm.isExternalPurchase,
        image: uploadFile,
      };
      if (editing) {
        const res = await updateSparePart(editing.id, {
          ...payload,
          removeImage: Boolean(editing.imageUrl) && !imageFile && !imagePreview,
        });
        if (!res.ok) {
          setAddError(res.error);
          return;
        }
        setParts((prev) => prev.map((p) => (p.id === res.item.id ? res.item : p)));
        resetAddForm();
        setMode('in');
        setToast(`แก้ไขสินค้า ${res.item.code} เรียบร้อยแล้ว`);
      } else {
        const res = await createSparePart({ ...payload, stockQty });
        if (!res.ok) {
          setAddError(res.error);
          return;
        }
        setParts((prev) => [res.item, ...prev]);
        const createdMovement = res.movement;
        if (createdMovement) setMovements((prev) => [createdMovement, ...prev]);
        resetAddForm();
        setMode('in');
        setToast(`เพิ่มสินค้า ${res.item.code} เรียบร้อยแล้ว`);
      }
      router.refresh();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setAddError(err instanceof Error ? err.message : editing ? 'แก้ไขสินค้าไม่สำเร็จ' : 'เพิ่มสินค้าไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const lowCount = parts.filter(isLowStock).length;
  const stockValue = parts.reduce((sum, p) => sum + p.stockQty * p.costPerUnit, 0);
  const cards = onlyLow ? filteredParts.filter(isLowStock) : filteredParts;
  // Restocking the last low item can leave the current page empty.
  const page = Math.min(cardPage, Math.max(0, Math.ceil(cards.length / CARDS_PER_PAGE) - 1));
  const receiveCode = batchBarcode.trim();
  const receivePart = receiveCode
    ? parts.find((p) => p.barcode === receiveCode || p.code === receiveCode)
    : undefined;
  const receiveQty = Math.max(0, Math.floor(Number(batchQty)) || 0);

  const stockRows = filteredParts.map((p, idx) => ({ ...p, seq: idx + 1 }));

  const openStockRow = ({ field, row }: { field: string; row: SparePartItem }) => {
    if (field !== 'actions') setSelectedPart(row);
  };

  const openMovementRow = ({ row }: { row: StockMovement }) => {
    // shortcut: ledger rows carry only the part name, match by code once the backend returns it.
    const matches = parts.filter((part) => part.name === row.partName);
    if (matches.length === 1) setSelectedPart(matches[0]);
    else setToast('ระบุอะไหล่จากชื่อนี้ไม่ได้ กรุณาค้นหาในตารางสต๊อกคงเหลือ');
  };

  const stockColumns: GridColDef<SparePartItem & { seq: number }>[] = [
    {
      field: 'seq',
      headerName: 'ลำดับ',
      flex: 0.5,
      minWidth: 48,
      align: 'right',
      headerAlign: 'right',
    },
    {
      field: 'code',
      headerName: 'รหัส',
      flex: 0.9,
      minWidth: 88,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700, color: MC_COLORS.greenDark }}>{row.code}</Typography>
      ),
    },
    {
      field: 'name',
      headerName: 'ชื่ออะไหล่',
      flex: 1.8,
      minWidth: 150,
      renderCell: ({ row }) => (
        <Typography noWrap title={row.name} sx={{ fontWeight: 600, width: '100%' }}>
          {row.name}
        </Typography>
      ),
    },
    { field: 'unit', headerName: 'หน่วยนับ', flex: 0.65, minWidth: 60 },
    { field: 'barcode', headerName: 'บาร์โค้ด', flex: 1.05, minWidth: 108 },
    {
      field: 'costPerUnit',
      headerName: 'ต้นทุน/หน่วย',
      flex: 0.9,
      minWidth: 92,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value: number) => `฿${value.toLocaleString()}`,
    },
    {
      field: 'reorderPoint',
      headerName: 'เกณฑ์ขั้นต่ำ',
      flex: 0.7,
      minWidth: 70,
      align: 'right',
      headerAlign: 'right',
    },
    {
      field: 'stockQty',
      headerName: 'คงเหลือ',
      flex: 0.75,
      minWidth: 74,
      align: 'center',
      headerAlign: 'center',
      renderCell: ({ row }) => (
        <Box
          component="span"
          sx={{
            display: 'inline-block',
            px: 1.5,
            py: 0.3,
            borderRadius: 99,
            fontWeight: 800,
            fontSize: 12,
            bgcolor: row.stockQty <= row.reorderPoint ? '#fee2e2' : '#dcfce7',
            color: row.stockQty <= row.reorderPoint ? '#b91c1c' : '#15803d',
          }}
        >
          {row.stockQty}
        </Box>
      ),
    },
    {
      field: 'actions',
      headerName: 'ดำเนินการ',
      flex: 0.7,
      minWidth: 96,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: ({ row }) => (
        <Button size="small" onClick={() => openEditForm(row)} sx={{ fontWeight: 700 }}>
          แก้ไข
        </Button>
      ),
    },
  ];

  const movementColumns: GridColDef<StockMovement>[] = [
    { field: 'timestamp', headerName: 'วันเวลา', flex: 1.1, minWidth: 114 },
    {
      field: 'partName',
      headerName: 'รายการ',
      flex: 1.5,
      minWidth: 140,
      renderCell: ({ row }) => (
        <Typography noWrap title={row.partName} sx={{ fontWeight: 700, width: '100%' }}>
          {row.partName}
        </Typography>
      ),
    },
    { field: 'type', headerName: 'ประเภท', flex: 0.85, minWidth: 86 },
    {
      field: 'change',
      headerName: 'เปลี่ยนแปลง',
      flex: 0.8,
      minWidth: 82,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => (
        <Typography
          sx={{
            fontWeight: 800,
            fontSize: 13.5,
            color: row.change > 0 ? '#15803d' : '#c2410c',
          }}
        >
          {row.change > 0 ? `+${row.change}` : row.change}
        </Typography>
      ),
    },
    {
      field: 'balance',
      headerName: 'คงเหลือ',
      flex: 0.7,
      minWidth: 70,
      align: 'right',
      headerAlign: 'right',
    },
    { field: 'refDoc', headerName: 'เอกสารอ้างอิง', flex: 1, minWidth: 104 },
    { field: 'actor', headerName: 'ผู้ดำเนินการ', flex: 0.9, minWidth: 90 },
  ];

  return (
    <McPageShell
      title="คลังอะไหล่"
      subtitle={
        isPhone
          ? 'สต๊อกพื้นห้องเทคนิค · รับเข้า เพิ่มสินค้า และพิมพ์ป้าย'
          : 'ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time'
      }
    >
      {isPhone ? (
        <>
          <Box
            sx={{ mb: 1.5, display: 'grid', gap: 1, gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.4fr)' }}
          >
            {[
              { label: 'อะไหล่ในคลัง', value: parts.length.toLocaleString(), unit: 'รายการ', warn: false },
              { label: 'ต่ำ/หมด', value: lowCount.toLocaleString(), unit: 'รายการ', warn: lowCount > 0 },
              { label: 'มูลค่าสต๊อก', value: `฿${Math.round(stockValue).toLocaleString()}`, unit: 'บาท', warn: false },
            ].map((item) => (
              <Box
                key={item.label}
                sx={{
                  ...mcCardSx,
                  p: 1.25,
                  ...(item.warn && {
                    bgcolor: MC_COLORS.yellowSoft,
                    border: `1px solid ${MC_COLORS.yellowBorder}`,
                  }),
                }}
              >
                <Typography noWrap sx={{ fontSize: 12, fontWeight: 600, color: MC_COLORS.textSecondary }}>
                  {item.label}
                </Typography>
                <Typography
                  sx={{
                    fontSize: 18,
                    fontWeight: 800,
                    lineHeight: 1.4,
                    overflowWrap: 'anywhere',
                    color: item.warn ? '#b45309' : MC_COLORS.greenDark,
                  }}
                >
                  {item.value}
                </Typography>
                <Typography sx={{ fontSize: 12, color: MC_COLORS.textSecondary }}>{item.unit}</Typography>
              </Box>
            ))}
          </Box>

          <PhoneSegments
            value={mode === 'edit' ? null : mode}
            options={[
              { key: 'in', label: 'รับเข้า' },
              { key: 'add', label: 'เพิ่มสินค้า' },
              { key: 'qr', label: 'บาร์โค้ด / QR' },
            ]}
            onChange={(key) => (key === 'add' ? openAddForm() : setMode(key))}
          />
        </>
      ) : (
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
                    openAddForm();
                  } else {
                    setMode(item.key as 'in' | 'qr');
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
      )}

      {mode === 'add' || mode === 'edit' ? (
        <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
          <Box sx={{ p: { xs: 2.5, md: 3.5 }, pb: { xs: 1.5, md: 2 } }}>
            <Box
              sx={{
                display: 'inline-block',
                px: 1.5,
                py: 0.35,
                borderRadius: 99,
                bgcolor: MC_COLORS.greenSoft,
                color: MC_COLORS.greenText,
                fontSize: 11.5,
                fontWeight: 700,
                mb: 1,
              }}
            >
              คลังพื้นห้องเทคนิค
            </Box>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>
              {mode === 'edit' ? `แก้ไขข้อมูลสินค้า ${editingPart?.code ?? ''}` : 'เพิ่มสินค้าใหม่'}
            </Typography>
            <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary, mt: 0.5 }}>
              {mode === 'edit'
                ? 'แก้ไขรายละเอียดสินค้า ราคา เกณฑ์แจ้งเตือน และรูปภาพ (จำนวนคงเหลือแก้ผ่านการรับเข้าเท่านั้น)'
                : 'สร้างข้อมูลสินค้าใหม่ก่อนนำไปรับเข้าหรือเลือกใช้ในงานซ่อม'}
            </Typography>
          </Box>

          <Box sx={{ px: { xs: 2.5, md: 3.5 }, pb: 3.5 }}>
            {addError && (
              <Alert severity="error" sx={{ mb: 2.5 }}>
                {addError}
              </Alert>
            )}
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  รหัสอะไหล่
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ display: 'block', mb: 0.75, color: MC_COLORS.textSecondary, fontSize: 11 }}
                >
                  {mode === 'edit'
                    ? 'แก้ไขรหัสได้หากจำเป็นต้องเปลี่ยน'
                    : 'ระบบสร้างรหัส SP ต่อเนื่องให้อัตโนมัติ'}
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="สร้างอัตโนมัติ เช่น SP-00001"
                  value={partForm.code}
                  onChange={(e) => setPartForm((p) => ({ ...p, code: e.target.value }))}
                  sx={INPUT_SX}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex' }}>
                <Box
                  component="label"
                  sx={{
                    position: 'relative',
                    flex: 1,
                    minHeight: 96,
                    borderRadius: '12px',
                    border: `1px solid ${MC_COLORS.greenBorder}`,
                    bgcolor: '#f3faf5',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    px: 2,
                    pt: 2.5,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      position: 'absolute',
                      top: 10,
                      right: 14,
                      color: MC_COLORS.textSecondary,
                      fontSize: 11,
                    }}
                  >
                    ใช้บาร์โค้ดที่มีมากับสินค้า
                  </Typography>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Checkbox
                      checked={partForm.isExternalPurchase}
                      onChange={(e) =>
                        setPartForm((p) => ({ ...p, isExternalPurchase: e.target.checked }))
                      }
                      sx={{
                        p: 0.5,
                        color: MC_COLORS.greenBorder,
                        '&.Mui-checked': { color: MC_COLORS.greenPrimary },
                      }}
                    />
                    <Typography
                      sx={{ fontWeight: 800, color: MC_COLORS.greenDark, fontSize: 14.5 }}
                    >
                      สินค้าซื้อจากภายนอก
                    </Typography>
                  </Stack>
                </Box>
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  บาร์โค้ด
                </Typography>
                <Stack direction="row" spacing={1}>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="ยิงหรือกรอกบาร์โค้ดสินค้า"
                    value={partForm.barcode}
                    onChange={(e) => setPartForm((p) => ({ ...p, barcode: e.target.value }))}
                    sx={INPUT_SX}
                  />
                  {isPhone && (
                    <BarcodeScanButton onScan={(barcode) => setPartForm((p) => ({ ...p, barcode }))} />
                  )}
                </Stack>
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  ERP Material Code
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="รหัสวัตถุดิบใน ERP (ถ้ามี)"
                  value={partForm.erpMaterialCode}
                  onChange={(e) => setPartForm((p) => ({ ...p, erpMaterialCode: e.target.value }))}
                  sx={INPUT_SX}
                />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  ชื่ออะไหล่
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="เช่น ลูกปืน 6204"
                  value={partForm.name}
                  onChange={(e) => setPartForm((p) => ({ ...p, name: e.target.value }))}
                  sx={INPUT_SX}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  หน่วยนับ
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="ชิ้น"
                  value={partForm.unit}
                  onChange={(e) => setPartForm((p) => ({ ...p, unit: e.target.value }))}
                  sx={INPUT_SX}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  {mode === 'edit' ? 'จำนวนคงเหลือ (แก้ผ่านการรับเข้า)' : 'ยอดตั้งต้น'}
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  value={partForm.stockQty}
                  disabled={mode === 'edit'}
                  onChange={(e) => setPartForm((p) => ({ ...p, stockQty: e.target.value }))}
                  sx={INPUT_SX}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  เกณฑ์แจ้งเตือนสต๊อกต่ำ
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  value={partForm.reorderPoint}
                  onChange={(e) => setPartForm((p) => ({ ...p, reorderPoint: e.target.value }))}
                  sx={INPUT_SX}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  ผู้ขายหลัก
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="ชื่อ Supplier (ถ้ามี)"
                  value={partForm.supplierName}
                  onChange={(e) => setPartForm((p) => ({ ...p, supplierName: e.target.value }))}
                  sx={INPUT_SX}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  ที่จัดเก็บ
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  value={partForm.storageLocation}
                  InputProps={{ readOnly: true }}
                  sx={INPUT_SX}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  รูปแบบราคาที่ได้รับ
                </Typography>
                <Select
                  fullWidth
                  size="small"
                  value={partForm.priceMode}
                  onChange={(e) =>
                    setPartForm((p) => ({ ...p, priceMode: e.target.value as SparePartPriceMode }))
                  }
                  sx={{ borderRadius: '10px', bgcolor: '#f8faf9' }}
                >
                  <MenuItem value="excl">ราคาก่อน VAT</MenuItem>
                  <MenuItem value="incl">ราคารวม VAT</MenuItem>
                </Select>
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  {partForm.priceMode === 'incl'
                    ? 'ราคาต้นทุน/หน่วย รวม VAT (บาท)'
                    : 'ราคาต้นทุน/หน่วย ก่อน VAT (บาท)'}
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  inputProps={{ min: 0, step: 0.01 }}
                  value={partForm.costInput}
                  onChange={(e) => setPartForm((p) => ({ ...p, costInput: e.target.value }))}
                  sx={INPUT_SX}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
                    display: 'block',
                    mb: 0.75,
                    color: MC_COLORS.textPrimary,
                    fontSize: 12.5,
                  }}
                >
                  VAT (%) — ไม่บังคับ
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  inputProps={{ min: 0, max: 100, step: 0.01 }}
                  placeholder="เช่น 7 หรือเว้นว่าง"
                  value={partForm.vatRate}
                  onChange={(e) => setPartForm((p) => ({ ...p, vatRate: e.target.value }))}
                  sx={INPUT_SX}
                />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', md: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { md: 'center' },
                    gap: 1,
                    px: 1.75,
                    py: 1.25,
                    borderRadius: '10px',
                    bgcolor: MC_COLORS.yellowSoft,
                    color: MC_COLORS.yellowText,
                    fontSize: 11.5,
                    lineHeight: 1.6,
                  }}
                >
                  <Box component="span">
                    หากใบกำกับแสดงราคารวม VAT ให้เลือก “ราคารวม VAT” และกรอกยอดรวมจริง เช่น 130.00
                    ระบบจะถอด VAT และรักษายอดรวมไว้ตรง 130.00 บาท
                  </Box>
                  {costPreview &&
                    (Number(partForm.costInput) > 0 || partForm.vatRate.trim() !== '') && (
                      <Box component="span" sx={{ fontWeight: 800, whiteSpace: { md: 'nowrap' } }}>
                        ก่อน VAT ฿{formatMoney(costPreview.costPerUnit)} · VAT ฿
                        {formatMoney(costPreview.vatAmount)} · รวม ฿
                        {formatMoney(costPreview.costInclVat)}
                      </Box>
                    )}
                </Box>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => {
                    handleImagePicked(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <Box
                  onClick={() => imageInputRef.current?.click()}
                  sx={{
                    border: `1.5px dashed ${MC_COLORS.greenBorder}`,
                    borderRadius: '12px',
                    bgcolor: '#f8fbf9',
                    py: imagePreview ? 1.5 : 2.25,
                    px: 2,
                    textAlign: 'center',
                    cursor: 'pointer',
                    '&:hover': { bgcolor: '#f3faf5' },
                  }}
                >
                  {imagePreview ? (
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={1.5}
                      alignItems="center"
                      justifyContent="center"
                    >
                      <Box
                        component="button"
                        type="button"
                        aria-label="ดูตัวอย่างรูปภาพอะไหล่"
                        onClick={(e) => {
                          e.stopPropagation();
                          setImageLightboxOpen(true);
                        }}
                        sx={{
                          flexShrink: 0,
                          width: 92,
                          height: 92,
                          p: 0,
                          border: `1px solid ${MC_COLORS.cardBorder}`,
                          borderRadius: '10px',
                          overflow: 'hidden',
                          bgcolor: '#ffffff',
                          cursor: 'zoom-in',
                          display: 'block',
                        }}
                      >
                        <Box
                          component="img"
                          src={imagePreview}
                          alt="ตัวอย่างรูปภาพอะไหล่"
                          sx={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block',
                          }}
                        />
                      </Box>
                      <Box sx={{ textAlign: { xs: 'center', sm: 'left' } }}>
                        <Typography
                          sx={{ fontWeight: 800, color: MC_COLORS.greenDark, fontSize: 13.5 }}
                        >
                          {imageFile?.name}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: MC_COLORS.textSecondary, display: 'block' }}
                        >
                          {imageFile
                            ? `${Math.max(1, Math.round(imageFile.size / 1024))} KB`
                            : ''}
                        </Typography>
                        <Stack
                          direction="row"
                          spacing={0.5}
                          justifyContent={{ xs: 'center', sm: 'flex-start' }}
                        >
                          <Button
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              imageInputRef.current?.click();
                            }}
                            sx={{ mt: 0.5, color: MC_COLORS.greenText, fontWeight: 700 }}
                          >
                            เปลี่ยนรูป
                          </Button>
                          <Button
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              clearImage();
                            }}
                            sx={{ mt: 0.5, color: '#b91c1c', fontWeight: 700 }}
                          >
                            ลบรูปภาพ
                          </Button>
                        </Stack>
                      </Box>
                    </Stack>
                  ) : (
                    <>
                      {isPhone && (
                        <Box sx={{ mb: 0.5, display: 'grid', justifyItems: 'center' }}>
                          <PhoneIcon icon="mc:camera" size={40} />
                        </Box>
                      )}
                      <Typography
                        sx={{ fontWeight: 800, color: MC_COLORS.greenDark, fontSize: 13.5 }}
                      >
                        + แนบรูปภาพอะไหล่
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: MC_COLORS.textSecondary, display: 'block', mt: 0.5 }}
                      >
                        รองรับ JPG, PNG หรือ WebP ระบบจะลดขนาดไฟล์ให้อัตโนมัติ
                      </Typography>
                    </>
                  )}
                </Box>
              </Grid>
            </Grid>
          </Box>

          <Box
            sx={{
              px: { xs: 2.5, md: 3.5 },
              py: 2.25,
              borderTop: `1px solid ${MC_COLORS.cardBorder}`,
              display: 'flex',
              justifyContent: 'flex-end',
              flexWrap: 'wrap',
              gap: 1.5,
            }}
          >
            <Button
              onClick={() => {
                setMode('in');
                setEditingPart(null);
              }}
              disabled={busy}
              sx={mcOutlinedBtnSx}
            >
              กลับหน้าสต็อกรับเข้า
            </Button>
            <Button
              variant="contained"
              startIcon={isPhone && <Iconify icon="mc:check" />}
              onClick={handleSavePart}
              disabled={busy}
              sx={mcPrimaryBtnSx}
            >
              {busy
                ? 'กำลังบันทึก...'
                : mode === 'edit'
                  ? 'บันทึกการแก้ไข'
                  : 'บันทึกสินค้าใหม่'}
            </Button>
          </Box>
        </Box>
      ) : mode === 'qr' ? (
        <SparePartPrintPanel parts={parts} onToast={setToast} />
      ) : isPhone ? (
        <>
          {(lowCount > 0 || onlyLow) && (
            <ButtonBase
              aria-pressed={onlyLow}
              onClick={() => {
                setOnlyLow(!onlyLow);
                setCardPage(0);
              }}
              sx={{
                p: 1.5,
                mb: 1.5,
                gap: 1.25,
                width: 1,
                textAlign: 'left',
                borderRadius: '14px',
                color: onlyLow ? '#1b1600' : MC_COLORS.yellowText,
                bgcolor: onlyLow ? MC_COLORS.yellowPrimary : '#fff8ec',
                border: `1px solid ${onlyLow ? MC_COLORS.yellowPrimary : MC_COLORS.yellowBorder}`,
              }}
            >
              <Box
                component="span"
                sx={{
                  width: 34,
                  height: 34,
                  flexShrink: 0,
                  display: 'grid',
                  color: '#b45309',
                  bgcolor: '#ffffff',
                  placeItems: 'center',
                  borderRadius: '10px',
                }}
              >
                <Iconify icon="mc:alert" />
              </Box>
              <Box sx={{ flexGrow: 1 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 800 }}>
                  {onlyLow ? 'กำลังแสดงเฉพาะรายการต่ำ/หมด' : `สต๊อกต่ำ/หมด ${lowCount} รายการ`}
                </Typography>
                <Typography sx={{ fontSize: 12.5 }}>
                  {onlyLow ? 'แตะเพื่อแสดงอะไหล่ทั้งหมด' : 'แตะเพื่อดูเฉพาะรายการที่ต้องเติม'}
                </Typography>
              </Box>
              <Iconify icon="mc:chevron-right" />
            </ButtonBase>
          )}

          <Box ref={receiveRef} sx={{ ...mcCardSx, p: 1.75, mb: 2.5, scrollMarginTop: 80 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.06em' }}>
                รับเข้าสต๊อก
              </Typography>
              <PhonePill tone="green" icon="mc:download">รับเข้า</PhonePill>
            </Stack>
            <Typography variant="subtitle1" sx={{ mb: 1.5, fontWeight: 800 }}>
              ยิงบาร์โค้ด 1 ครั้ง แล้วกรอกจำนวน
            </Typography>

            <Typography component="label" htmlFor="sp-barcode" sx={phoneLabelSx}>บาร์โค้ดสินค้า</Typography>
            <Stack direction="row" spacing={1}>
              <TextField
                id="sp-barcode"
                fullWidth
                placeholder="สแกนหรือกรอกบาร์โค้ด"
                value={batchBarcode}
                onChange={(e) => setBatchBarcode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleReceiveBatch();
                  }
                }}
                sx={INPUT_SX}
              />
              <BarcodeScanButton onScan={setBatchBarcode} />
            </Stack>

            {receivePart ? (
              <Box
                sx={{
                  mt: 1.25,
                  p: 1.25,
                  gap: 1.25,
                  display: 'flex',
                  alignItems: 'center',
                  borderRadius: '13px',
                  bgcolor: '#f7faf8',
                  border: `1px solid ${MC_COLORS.greenBorder}`,
                }}
              >
                <PhoneIcon icon="mc:box" size={44} />
                <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 800, overflowWrap: 'anywhere' }}>
                  {receivePart.name}
                </Typography>
                <Typography sx={{ fontSize: 13, color: MC_COLORS.textSecondary }}>
                  {receivePart.code} · คงเหลือ {receivePart.stockQty}{' '}
                  <Iconify icon="mc:arrow-right" width={14} sx={{ verticalAlign: '-2px' }} />{' '}
                  <Box component="b" sx={{ fontSize: 16, color: MC_COLORS.greenDark }}>
                    {receivePart.stockQty + receiveQty}
                  </Box>{' '}
                  {receivePart.unit} หลังรับเข้า
                </Typography>
                </Box>
              </Box>
            ) : (
              batchBarcode.trim() && (
                <Typography sx={{ mt: 0.75, fontSize: 12.5, color: '#b45309' }}>
                  ยังไม่พบอะไหล่จากบาร์โค้ดหรือรหัสนี้
                </Typography>
              )
            )}

            <Box sx={{ my: 1.5 }}>
              <Typography component="label" htmlFor="sp-qty" sx={phoneLabelSx}>จำนวนรับเข้า</Typography>
              <QtyStepper id="sp-qty" label="จำนวนรับเข้า" value={batchQty} onChange={setBatchQty} />
            </Box>

            <Typography component="label" htmlFor="sp-ref" sx={phoneLabelSx}>เลขที่เอกสาร</Typography>
            <TextField
              id="sp-ref"
              fullWidth
              placeholder="PO / GR"
              value={batchRefDoc}
              onChange={(e) => setBatchRefDoc(e.target.value)}
              sx={INPUT_SX}
            />
            <Button
              fullWidth
              variant="contained"
              disabled={busy}
              startIcon={<Iconify icon="mc:check" />}
              onClick={handleReceiveBatch}
              sx={{ ...mcPrimaryBtnSx, mt: 1.75, minHeight: 46 }}
            >
              {busy ? 'กำลังบันทึก...' : `บันทึกรับเข้า${receivePart ? ` ${receiveQty} ${receivePart.unit}` : ''}`}
            </Button>
          </Box>

          <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>สต๊อกคงเหลือในคลัง</Typography>
            <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>{cards.length} รายการ</Typography>
          </Stack>
          <PhoneSearch
            label="ค้นหาอะไหล่"
            placeholder="ค้นหาชื่อ รหัส หรือบาร์โค้ด"
            value={search}
            onChange={(value) => {
              setSearch(value);
              setCardPage(0);
            }}
          />

          {cards.length === 0 && (
            <PhoneEmpty>ไม่พบอะไหล่ที่ค้นหา</PhoneEmpty>
          )}
          <Stack spacing={1.25}>
            {cards.slice(page * CARDS_PER_PAGE, (page + 1) * CARDS_PER_PAGE).map((part) => {
              const level = stockLevel(part);
              return (
                <Box key={part.id} sx={{ ...mcCardSx, p: 1.75, borderColor: level.border, bgcolor: level.cardBg }}>
                  <ButtonBase
                    onClick={() => setSelectedPart(part)}
                    sx={{ width: 1, display: 'block', textAlign: 'left', borderRadius: '8px' }}
                  >
                    <Stack direction="row" spacing={1.25}>
                      <PhoneIcon icon="mc:box" />
                      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                        <Typography sx={{ fontSize: 15, fontWeight: 800, overflowWrap: 'anywhere' }}>
                          {part.name}
                        </Typography>
                        <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, overflowWrap: 'anywhere' }}>
                          {[part.code, part.barcode].filter(Boolean).join(' · ')}
                        </Typography>
                      </Box>
                      <Box sx={{ flexShrink: 0, textAlign: 'right' }}>
                        <Typography sx={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1, color: level.color }}>
                          {part.stockQty}
                        </Typography>
                        <Typography sx={{ fontSize: 12, color: MC_COLORS.textSecondary }}>{part.unit}</Typography>
                      </Box>
                    </Stack>
                    <Stack direction="row" flexWrap="wrap" alignItems="center" sx={{ mt: 1, gap: 1 }}>
                      <PhonePill tone={level.tone}>{level.label}</PhonePill>
                      <Typography component="span" sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                        ต้นทุน <b>฿{part.costPerUnit.toLocaleString()}</b>/{part.unit} · ขั้นต่ำ{' '}
                        <b>{part.reorderPoint}</b>
                      </Typography>
                      <Iconify icon="mc:chevron-right" width={16} sx={{ ml: 'auto', color: MC_COLORS.textMuted }} />
                    </Stack>
                  </ButtonBase>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ mt: 1.5, pt: 1.5, borderTop: `1px solid ${MC_COLORS.cardBorder}` }}
                  >
                    <Button
                      startIcon={<Iconify icon="mc:download" />}
                      onClick={() => {
                        setBatchBarcode(part.barcode || part.code);
                        receiveRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      sx={{ flex: 2, minHeight: 44, fontWeight: 700, color: MC_COLORS.greenText, bgcolor: MC_COLORS.greenSoft }}
                    >
                      รับเข้าสินค้านี้
                    </Button>
                    <Button startIcon={<Iconify icon="mc:edit" />} onClick={() => openEditForm(part)} sx={{ ...mcOutlinedBtnSx, flex: 1, minHeight: 44 }}>
                      แก้ไข
                    </Button>
                  </Stack>
                </Box>
              );
            })}
          </Stack>
          <PhonePager count={cards.length} page={page} perPage={CARDS_PER_PAGE} onChange={setCardPage} />

          <Typography variant="subtitle1" sx={{ mt: 2.5, mb: 1, fontWeight: 800 }}>
            ประวัติการเคลื่อนไหวล่าสุด
          </Typography>
          <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
            {movements.length === 0 && (
              <Typography sx={{ p: 3, textAlign: 'center', color: MC_COLORS.textSecondary }}>
                ยังไม่มีการเคลื่อนไหวสต๊อก
              </Typography>
            )}
            {movements.slice(movePage * MOVES_PER_PAGE, (movePage + 1) * MOVES_PER_PAGE).map((row) => (
              <ButtonBase
                key={row.id}
                onClick={() => openMovementRow({ row })}
                sx={{
                  p: 1.75,
                  gap: 1.25,
                  width: 1,
                  textAlign: 'left',
                  borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                }}
              >
                <PhoneIcon
                  size={34}
                  tone={row.change > 0 ? 'green' : 'orange'}
                  icon={row.change > 0 ? 'mc:download' : 'mc:upload'}
                />
                <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                  <Typography sx={{ fontSize: 14, fontWeight: 700, overflowWrap: 'anywhere' }}>
                    {row.partName}
                  </Typography>
                  <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, overflowWrap: 'anywhere' }}>
                    {[row.type, row.refDoc, row.actor, row.timestamp].filter((v) => v && v !== '-').join(' · ')}
                  </Typography>
                </Box>
                <Box sx={{ flexShrink: 0, textAlign: 'right' }}>
                  <Typography sx={{ fontSize: 16, fontWeight: 800, color: row.change > 0 ? '#15803d' : '#c2410c' }}>
                    {row.change > 0 ? `+${row.change}` : row.change}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: MC_COLORS.textSecondary }}>คงเหลือ {row.balance}</Typography>
                </Box>
              </ButtonBase>
            ))}
            <PhonePager
              count={movements.length}
              page={movePage}
              perPage={MOVES_PER_PAGE}
              onChange={setMovePage}
            />
          </Box>
        </>
      ) : (
        <>
      {/* Unified Receive card */}
      <Box sx={{ ...mcCardSx, p: 2.75, mb: 2.5 }}>
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.25 }}>
          <Box sx={{ px: 1.25, py: 0.25, borderRadius: 99, bgcolor: '#e9f3ed', color: MC_COLORS.greenText, fontSize: 11.5, fontWeight: 700 }}>
            รับเข้าสต็อก
          </Box>
        </Stack>
        <Typography variant="h6" sx={{ fontWeight: 800 }}>ยิงบาร์โค้ด 1 ครั้ง แล้วกรอกจำนวน</Typography>
        <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
          ใส่จำนวน 1 สำหรับรับเข้าทีละชิ้น หรือระบุจำนวนมากกว่าสำหรับรับเข้าเป็นชุด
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
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleReceiveBatch();
                }
              }}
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
            onClick={openAddForm}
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

        <DataGrid
          rows={stockRows}
          columns={stockColumns}
          getRowId={(row) => row.id}
          getRowClassName={() => 'mc-row-interactive'}
          onCellClick={openStockRow}
          onCellKeyDown={(params, event) => {
            if (event.key === 'Enter') openStockRow(params);
          }}
          autoHeight
          disableRowSelectionOnClick
          showToolbar={false}
          rowHeight={52}
          columnHeaderHeight={44}
          pageSizeOptions={[10, 25, 50]}
          initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
          sx={mcDataGridSx}
          localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ไม่พบอะไหล่ที่ค้นหา' }}
        />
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

        <DataGrid
          rows={movements}
          columns={movementColumns}
          getRowId={(row) => row.id}
          getRowClassName={() => 'mc-row-interactive'}
          onCellClick={openMovementRow}
          onCellKeyDown={(params, event) => {
            if (event.key === 'Enter') openMovementRow(params);
          }}
          autoHeight
          disableRowSelectionOnClick
          showToolbar={false}
          rowHeight={52}
          columnHeaderHeight={44}
          pageSizeOptions={[10, 25, 50]}
          initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
          sx={mcDataGridSx}
          localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ยังไม่มีการเคลื่อนไหวสต๊อก' }}
        />
      </Box>

        </>
      )}

      {selectedPart && (
        <StockPartDetailDialog
          part={selectedPart}
          onClose={() => setSelectedPart(null)}
          onOpenDoc={setSelectedDocNo}
        />
      )}
      <BranchTransferDetailDialog docNo={selectedDocNo} onClose={() => setSelectedDocNo(null)} />
      <ImagePreviewDialog
        target={
          imageLightboxOpen && imagePreview
            ? {
                kind: 'url',
                url: imagePreview,
                title: imageFile?.name ?? editingPart?.name ?? 'รูปภาพอะไหล่',
              }
            : null
        }
        onClose={() => setImageLightboxOpen(false)}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={2500}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={isPhone ? { vertical: 'top', horizontal: 'center' } : undefined}
      />
    </McPageShell>
  );
}
