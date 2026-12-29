'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { SparePartPriceMode } from './types';
import type { McToastMessage } from './toast-message';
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
import TextField from '@mui/material/TextField';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import FormControlLabel from '@mui/material/FormControlLabel';

import { Iconify } from 'src/components/iconify';

import { useRunOnce } from './use-run-once';
import { McToast } from './components/mc-toast';
import { PillTabs } from './components/pill-tabs';
import { McPageShell } from './components/mc-shell';
import { toastError, toastWarning } from './toast-message';
import { SparePartPrintPanel } from './spare-part-print-panel';
import { ImagePreviewDialog } from './components/image-preview';
import { BarcodeScanButton } from './components/barcode-scan-button';
import { StockPartDetailDialog } from './components/stock-part-detail-dialog';
import { BranchTransferDetailDialog } from './components/branch-transfer-detail-dialog';
import {
  calculatePartCost,
  DEFAULT_STORAGE_LOCATION,
} from './spare-part-pricing';
import {
  createSparePart,
  updateSparePart,
  receiveStockBatch,
} from './api-client';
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

const INPUT_SX = { '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: MC_COLORS.surfaceSoft } };

const CARDS_PER_PAGE = 10;
const MOVES_PER_PAGE = 5;

function FormField({
  label,
  xs = 12,
  md = 4,
  children,
}: {
  label: string;
  xs?: number;
  md?: number;
  children: React.ReactNode;
}) {
  return (
    <Grid size={{ xs, md }}>
      <Typography sx={{ mb: 0.75, fontSize: 13, fontWeight: 700 }}>{label}</Typography>
      {children}
    </Grid>
  );
}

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
  const [toast, setToast] = useState<McToastMessage | null>(null);
  const [savingPart, setSavingPart] = useState(false);
  const { running, runOnce } = useRunOnce(setToast);
  const busy = savingPart || running !== null;

  const [batchBarcode, setBatchBarcode] = useState('');
  const [batchQty, setBatchQty] = useState('1');
  const [batchRefDoc, setBatchRefDoc] = useState('');

  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [onlyLow, setOnlyLow] = useState(false);
  const [cardPage, setCardPage] = useState(0);
  const [movePage, setMovePage] = useState(0);
  const receiveRef = useRef<HTMLDivElement>(null);
  const stockListRef = useRef<HTMLDivElement>(null);

  const [addError, setAddError] = useState<string | null>(null);
  const [partForm, setPartForm] = useState<SparePartForm>({ ...EMPTY_PART_FORM });
  const [showMore, setShowMore] = useState(false);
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

  const setPartFields = (fields: Partial<SparePartForm>) =>
    setPartForm((prev) => ({ ...prev, ...fields }));

  /** Shared props of the text fields that edit one value of the form. */
  const partField = (key: Exclude<keyof SparePartForm, 'isExternalPurchase'>) => ({
    fullWidth: true,
    size: 'small' as const,
    value: partForm[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setPartFields({ [key]: e.target.value }),
    sx: INPUT_SX,
  });

  const applyPartUpdate = (part: SparePartItem, movement?: StockMovement | null) => {
    setParts((prev) => prev.map((p) => (p.id === part.id ? part : p)));
    if (movement) setMovements((prev) => [movement, ...prev]);
  };

  const handleReceiveBatch = () => {
    if (busy) return;
    const qty = Math.floor(Number(batchQty));
    if (!batchBarcode.trim()) {
      setToast(toastWarning('กรุณายิงหรือกรอกบาร์โค้ดสินค้า'));
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setToast(toastWarning('จำนวนรับเข้าต้องมากกว่า 0'));
      return;
    }
    const receive = async () => {
      const res = await receiveStockBatch({
        barcode: batchBarcode,
        qty,
        refDoc: batchRefDoc,
      });
      if (!res.ok) {
        setToast(toastError(res.error));
        return;
      }
      applyPartUpdate(res.part, res.movement);
      setBatchBarcode('');
      setBatchQty('1');
      setBatchRefDoc('');
      setToast(`รับเข้า ${res.part.name} จำนวน ${qty} (คงเหลือ ${res.part.stockQty})`);
      router.refresh();
    };
    // The server may have saved it before the connection dropped; a retry would add it twice.
    runOnce(
      'receive',
      receive,
      'เชื่อมต่อไม่สำเร็จ กรุณารีเฟรชและตรวจยอดคงเหลือก่อนรับเข้าอีกครั้ง'
    );
  };

  const resetAddForm = () => {
    setPartForm({ ...EMPTY_PART_FORM });
    setAddError(null);
    setShowMore(false);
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
    setShowMore(true);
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

    setSavingPart(true);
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
      setSavingPart(false);
    }
  };

  const lowCount = parts.filter(isLowStock).length;
  const stockValue = parts.reduce((sum, p) => sum + p.stockQty * p.costPerUnit, 0);
  const cards = onlyLow ? filteredParts.filter(isLowStock) : filteredParts;
  // Restocking the last low item can leave the current page empty.
  const page = Math.min(cardPage, Math.max(0, Math.ceil(cards.length / CARDS_PER_PAGE) - 1));
  const toggleOnlyLow = () => {
    setOnlyLow(!onlyLow);
    setCardPage(0);
    // The list is below the receive form, out of sight on a phone.
    if (!onlyLow) stockListRef.current?.scrollIntoView({ behavior: 'smooth' });
  };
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
    else setToast(toastWarning('ระบุอะไหล่จากชื่อนี้ไม่ได้ กรุณาค้นหาในตารางสต๊อกคงเหลือ'));
  };

  const stockColumns: GridColDef<SparePartItem & { seq: number }>[] = [
    {
      field: 'seq',
      headerName: 'ลำดับ',
      flex: 0.5,
      minWidth: 62,
      align: 'right',
      headerAlign: 'right',
    },
    {
      field: 'code',
      headerName: 'รหัส',
      flex: 0.9,
      minWidth: 114,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700, fontSize: 13, color: MC_COLORS.greenDark }}>{row.code}</Typography>
      ),
    },
    {
      field: 'name',
      headerName: 'ชื่ออะไหล่',
      flex: 1.8,
      minWidth: 150,
      renderCell: ({ row }) => (
        <Typography noWrap title={row.name} sx={{ fontWeight: 600, fontSize: 13.5, width: '100%' }}>
          {row.name}
        </Typography>
      ),
    },
    { field: 'unit', headerName: 'หน่วยนับ', flex: 0.65, minWidth: 60 },
    { field: 'barcode', headerName: 'บาร์โค้ด', flex: 1.05, minWidth: 142 },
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
            bgcolor: row.stockQty <= row.reorderPoint ? MC_COLORS.dangerSoft : MC_COLORS.successSoft,
            color: row.stockQty <= row.reorderPoint ? MC_COLORS.danger : MC_COLORS.success,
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
      minWidth: 92,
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
    { field: 'timestamp', headerName: 'วันเวลา', flex: 1.1, minWidth: 114, cellClassName: 'mc-cell-wrap' },
    {
      field: 'partName',
      headerName: 'รายการ',
      flex: 1.5,
      minWidth: 140,
      renderCell: ({ row }) => (
        <Typography noWrap title={row.partName} sx={{ fontWeight: 700, fontSize: 13.5, width: '100%' }}>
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
            color: row.change > 0 ? MC_COLORS.success : MC_COLORS.orange,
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
    { field: 'refDoc', headerName: 'เอกสารอ้างอิง', flex: 1, minWidth: 138 },
    { field: 'actor', headerName: 'ผู้ดำเนินการ', flex: 0.9, minWidth: 100, cellClassName: 'mc-cell-wrap' },
  ];

  return (
    <McPageShell
      title="สต๊อกและรับเข้า"
      subtitle="สต๊อกพื้นห้องเทคนิค · รับเข้า เพิ่มสินค้า และพิมพ์ป้าย"
    >
      {isPhone ? (
        <PhoneSegments
          value={mode === 'edit' ? null : mode}
          options={[
            { key: 'in', label: 'รับเข้า' },
            { key: 'add', label: 'เพิ่มสินค้า' },
            { key: 'qr', label: 'บาร์โค้ด / QR' },
          ]}
          onChange={(key) => (key === 'add' ? openAddForm() : setMode(key))}
        />
      ) : (
        <PillTabs
          aria-label="เลือกงานคลังอะไหล่"
          value={mode === 'edit' ? null : mode}
          options={[
            { key: 'in', label: 'สต๊อกและรับเข้า', icon: 'mc:box' },
            { key: 'add', label: 'เพิ่มสินค้าใหม่', icon: 'mingcute:add-line' },
            { key: 'qr', label: 'พิมพ์บาร์โค้ด / QR Code', icon: 'mc:printer' },
          ]}
          onChange={(key) => (key === 'add' ? openAddForm() : setMode(key))}
          sx={{ mb: 2.5 }}
        />
      )}

      {mode === 'add' || mode === 'edit' ? (
        <Box sx={{ ...mcCardSx, p: { xs: 2, md: 3 } }}>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            {editingPart ? `แก้ไขสินค้า ${editingPart.code}` : 'เพิ่มสินค้าใหม่'}
          </Typography>
          {editingPart && (
            <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
              คงเหลือ {editingPart.stockQty} {editingPart.unit} · เพิ่มจำนวนได้ที่แท็บรับเข้า
            </Typography>
          )}

          <Grid container spacing={2} sx={{ mt: 1.5 }}>
            <FormField label="ชื่ออะไหล่ *" md={8}>
              <TextField {...partField('name')} placeholder="เช่น ลูกปืน 6204" />
            </FormField>
            <FormField label="หน่วยนับ *">
              <TextField {...partField('unit')} placeholder="เช่น ชิ้น" />
            </FormField>

            <FormField label="บาร์โค้ด" md={editingPart ? 8 : 4}>
              <Stack direction="row" spacing={1}>
                <TextField {...partField('barcode')} placeholder="ยิงหรือกรอกบาร์โค้ดสินค้า" />
                {isPhone && <BarcodeScanButton onScan={(barcode) => setPartFields({ barcode })} />}
              </Stack>
            </FormField>
            {!editingPart && (
              <FormField label="ยอดตั้งต้น" xs={6}>
                <TextField {...partField('stockQty')} type="number" />
              </FormField>
            )}
            <FormField label="เตือนเมื่อเหลือไม่เกิน" xs={editingPart ? 12 : 6}>
              <TextField {...partField('reorderPoint')} type="number" />
            </FormField>

            <FormField label="ราคาที่ได้รับ">
              <Select
                fullWidth
                size="small"
                value={partForm.priceMode}
                onChange={(e) => setPartFields({ priceMode: e.target.value as SparePartPriceMode })}
                sx={{ borderRadius: '10px', bgcolor: MC_COLORS.surfaceSoft }}
              >
                <MenuItem value="excl">ราคาก่อน VAT</MenuItem>
                <MenuItem value="incl">ราคารวม VAT</MenuItem>
              </Select>
            </FormField>
            <FormField label="ราคาต้นทุน/หน่วย (บาท)" xs={6}>
              <TextField
                {...partField('costInput')}
                type="number"
                inputProps={{ min: 0, step: 0.01 }}
              />
            </FormField>
            <FormField label="VAT (%)" xs={6}>
              <TextField
                {...partField('vatRate')}
                type="number"
                inputProps={{ min: 0, max: 100, step: 0.01 }}
                placeholder="เช่น 7 หรือเว้นว่าง"
              />
            </FormField>
            {costPreview && partForm.vatRate.trim() !== '' && (
              <Grid size={{ xs: 12 }}>
                <Typography sx={{ fontSize: 13, fontWeight: 700, color: MC_COLORS.greenText }}>
                  ก่อน VAT ฿{formatMoney(costPreview.costPerUnit)} · VAT ฿
                  {formatMoney(costPreview.vatAmount)} · รวม ฿{formatMoney(costPreview.costInclVat)}
                </Typography>
              </Grid>
            )}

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
                  bgcolor: MC_COLORS.surfaceSoft,
                  py: imagePreview ? 1.5 : 2.25,
                  px: 2,
                  textAlign: 'center',
                  cursor: 'pointer',
                  '&:hover': { bgcolor: MC_COLORS.surfaceTint },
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
                          sx={{ mt: 0.5, color: MC_COLORS.danger, fontWeight: 700 }}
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

            <Grid size={{ xs: 12 }}>
              <Button
                aria-expanded={showMore}
                onClick={() => setShowMore(!showMore)}
                endIcon={
                  <Iconify
                    icon="mc:chevron-right"
                    width={18}
                    sx={{ transform: showMore ? 'rotate(-90deg)' : 'rotate(90deg)' }}
                  />
                }
                sx={{ minHeight: 44, fontWeight: 700, color: MC_COLORS.greenText }}
              >
                ข้อมูลเพิ่มเติม (รหัส, ERP, ผู้ขาย)
              </Button>
            </Grid>
            {showMore && (
              <>
                <FormField label={editingPart ? 'รหัสอะไหล่ *' : 'รหัสอะไหล่'}>
                  <TextField {...partField('code')} placeholder="เว้นว่าง ระบบสร้างรหัส SP ให้" />
                </FormField>
                <FormField label="ERP Material Code">
                  <TextField {...partField('erpMaterialCode')} placeholder="รหัสวัตถุดิบใน ERP" />
                </FormField>
                <FormField label="ผู้ขายหลัก">
                  <TextField {...partField('supplierName')} placeholder="ชื่อ Supplier" />
                </FormField>
                <Grid size={{ xs: 12 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={partForm.isExternalPurchase}
                        onChange={(e) => setPartFields({ isExternalPurchase: e.target.checked })}
                        sx={{ '&.Mui-checked': { color: MC_COLORS.greenPrimary } }}
                      />
                    }
                    label="สินค้าซื้อจากภายนอก (ใช้บาร์โค้ดที่มากับสินค้า)"
                  />
                </Grid>
              </>
            )}
          </Grid>

          {addError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {addError}
            </Alert>
          )}
          <Stack direction="row" justifyContent="flex-end" spacing={1.5} sx={{ mt: 2.5 }}>
            <Button
              onClick={() => {
                resetAddForm();
                setMode('in');
              }}
              disabled={busy}
              sx={mcOutlinedBtnSx}
            >
              ยกเลิก
            </Button>
            <Button
              variant="contained"
              startIcon={isPhone && <Iconify icon="mc:check" />}
              onClick={handleSavePart}
              disabled={busy}
              sx={mcPrimaryBtnSx}
            >
              {busy ? 'กำลังบันทึก...' : editingPart ? 'บันทึกการแก้ไข' : 'บันทึกสินค้าใหม่'}
            </Button>
          </Stack>
        </Box>
      ) : mode === 'qr' ? (
        <SparePartPrintPanel parts={parts} onToast={setToast} />
      ) : isPhone ? (
        <>
          <Box
            sx={{ mb: 1.5, display: 'grid', gap: 1, gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.4fr)' }}
          >
            {[
              { label: 'อะไหล่ในคลัง', value: parts.length.toLocaleString(), unit: 'รายการ', warn: false },
              { label: 'ต่ำ/หมด', value: lowCount.toLocaleString(), unit: onlyLow ? 'กำลังแสดง' : lowCount > 0 ? 'แตะเพื่อดู' : 'รายการ', warn: lowCount > 0 },
              { label: 'มูลค่าสต๊อก', value: `฿${Math.round(stockValue).toLocaleString()}`, unit: 'บาท', warn: false },
            ].map((item) => (
              <Box
                key={item.label}
                {...(item.warn && { component: ButtonBase, 'aria-pressed': onlyLow, onClick: toggleOnlyLow })}
                sx={{
                  ...mcCardSx,
                  p: 1.25,
                  display: 'block',
                  textAlign: 'left',
                  ...(item.warn && {
                    bgcolor: MC_COLORS.yellowSoft,
                    border: `1px solid ${onlyLow ? MC_COLORS.warning : MC_COLORS.yellowBorder}`,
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
                    color: item.warn ? MC_COLORS.warning : MC_COLORS.greenDark,
                  }}
                >
                  {item.value}
                </Typography>
                <Typography sx={{ fontSize: 12, color: MC_COLORS.textSecondary }}>{item.unit}</Typography>
              </Box>
            ))}
          </Box>

          <Box ref={receiveRef} sx={{ ...mcCardSx, p: 1.75, mb: 2.5, scrollMarginTop: 80 }}>
            <Typography variant="subtitle1" sx={{ mb: 1.5, fontWeight: 800 }}>
              รับเข้าสต๊อก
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
                  bgcolor: MC_COLORS.surfaceSoft,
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
                <Typography sx={{ mt: 0.75, fontSize: 12.5, color: MC_COLORS.warning }}>
                  ยังไม่พบอะไหล่จากบาร์โค้ดหรือรหัสนี้
                </Typography>
              )
            )}

            <Box sx={{ my: 1.5 }}>
              <Typography component="label" htmlFor="sp-qty" sx={phoneLabelSx}>จำนวนรับเข้า</Typography>
              <QtyStepper id="sp-qty" label="จำนวนรับเข้า" value={batchQty} onChange={setBatchQty} />
            </Box>

            <Typography component="label" htmlFor="sp-ref" sx={phoneLabelSx}>เลขที่เอกสาร (ถ้ามี)</Typography>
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

          <Stack
            ref={stockListRef}
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 1, minHeight: 44, scrollMarginTop: 80 }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
              {onlyLow ? 'สต๊อกต่ำ/หมด' : 'สต๊อกคงเหลือ'} {cards.length} รายการ
            </Typography>
            {onlyLow && (
              <Button onClick={toggleOnlyLow} sx={{ minHeight: 44, fontWeight: 700, color: MC_COLORS.greenText }}>
                แสดงทั้งหมด
              </Button>
            )}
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
                  <Typography sx={{ fontSize: 16, fontWeight: 800, color: row.change > 0 ? MC_COLORS.success : MC_COLORS.orange }}>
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
        <Stack direction="row" spacing={1.5} alignItems="baseline" flexWrap="wrap" useFlexGap>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>รับเข้าสต๊อก</Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            ใส่จำนวนก่อนยิงบาร์โค้ด เพราะเมื่อยิงหรือกด Enter ระบบจะบันทึกทันที
          </Typography>
        </Stack>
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
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>เลขที่เอกสาร (ถ้ามี)</Typography>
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
              บันทึกรับเข้า
            </Button>
          </Grid>
        </Grid>
      </Box>

      {/* Current stock */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden', mb: 2.5 }}>
        <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}>
            สต๊อกคงเหลือ {filteredParts.length} รายการ
          </Typography>
          <TextField
            size="small"
            fullWidth
            placeholder="ค้นหาชื่อ รหัส หรือบาร์โค้ด"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ ...INPUT_SX, maxWidth: 480 }}
          />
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

      {/* Stock ledger */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Typography variant="h6" sx={{ p: 2.5, fontWeight: 800 }}>
          ประวัติการเคลื่อนไหวล่าสุด
        </Typography>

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

      <McToast message={toast} onClose={() => setToast(null)} />
    </McPageShell>
  );
}
