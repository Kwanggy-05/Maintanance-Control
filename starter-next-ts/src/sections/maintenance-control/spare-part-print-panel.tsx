'use client';

import type { SparePartItem } from './mock-data';
import type { McToastMessage } from './toast-message';

import { useRef, useMemo, useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Select from '@mui/material/Select';
import Checkbox from '@mui/material/Checkbox';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';

import { Iconify } from 'src/components/iconify';

import { mountHidden } from './report-export/render';
import { toastError, toastWarning } from './toast-message';
import { mcCardSx, MC_COLORS, mcPrimaryBtnSx, mcOutlinedBtnSx } from './theme';

// ----------------------------------------------------------------------

type LabelFormat = 'code128' | 'qrcode';
type LabelSizeId = '80x33';

type LabelSizeOption = {
  id: LabelSizeId;
  label: string;
  shortLabel: string;
  widthMm: number;
  heightMm: number;
};

const LABEL_FORMATS: { value: LabelFormat; label: string; badge: string }[] = [
  { value: 'code128', label: 'บาร์โค้ด Code 128', badge: 'BARCODE' },
  { value: 'qrcode', label: 'QR Code', badge: 'QR CODE' },
];

const LABEL_SIZES: LabelSizeOption[] = [
  {
    id: '80x33',
    label: '80 × 33 มม. · Zebra ZD230',
    shortLabel: '80 × 33 มม.',
    widthMm: 80,
    heightMm: 33,
  },
];

// 80 × 33 mm at 8 px/mm (203 dpi — native resolution of Zebra ZD230).
const LABEL_WIDTH_PX = 640;
const LABEL_HEIGHT_PX = 264;
const MAX_LABELS_PER_BATCH = 300;
const MAX_PREVIEW_LABELS = 12;

const FIELD_LABEL_SX = {
  fontWeight: 800,
  display: 'block',
  mb: 0.75,
  color: MC_COLORS.textPrimary,
  fontSize: 12.5,
};

const FIELD_INPUT_SX = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '10px',
    bgcolor: '#ffffff',
  },
};

const TOOLBAR_BTN_SX = {
  ...mcOutlinedBtnSx,
  bgcolor: '#eff7f2',
  color: MC_COLORS.greenText,
  border: `1px solid ${MC_COLORS.greenBorder}`,
  borderRadius: '10px',
  fontSize: 12.5,
  fontWeight: 700,
  px: 1.75,
  py: 0.8,
  '&:hover': {
    bgcolor: MC_COLORS.greenSoft,
    borderColor: MC_COLORS.greenBorder,
  },
};

type LabelAssets = Record<string, string>;

type LabelEntry = {
  part: SparePartItem;
  copyIndex: number;
};

function labelValueFor(part: SparePartItem) {
  return (part.barcode || part.code || '').trim();
}

function barcodeValueFor(part: SparePartItem) {
  const raw = labelValueFor(part);
  const ascii = raw.replace(/[^\x20-\x7E]/g, '');
  return ascii || part.code || part.id;
}

async function buildLabelAssets(parts: SparePartItem[], format: LabelFormat): Promise<LabelAssets> {
  if (typeof document === 'undefined') return {};
  const uniqueParts = Array.from(new Map(parts.map((part) => [part.id, part])).values());
  const next: LabelAssets = {};

  if (format === 'code128') {
    const { default: JsBarcode } = await import('jsbarcode');
    uniqueParts.forEach((part) => {
      const canvas = document.createElement('canvas');
      const render = (value: string) => {
        JsBarcode(canvas, value, {
          format: 'CODE128',
          width: 2,
          height: 96,
          displayValue: false,
          margin: 0,
          background: '#ffffff',
          lineColor: '#111111',
        });
        return canvas.toDataURL('image/png');
      };
      try {
        next[part.id] = render(barcodeValueFor(part));
      } catch {
        try {
          next[part.id] = render(part.code || part.id);
        } catch {
          // Leave empty when the value cannot be encoded.
        }
      }
    });
    return next;
  }

  const QRCode = await import('qrcode');
  for (const part of uniqueParts) {
    try {
      next[part.id] = await QRCode.toDataURL(labelValueFor(part) || part.code || part.id, {
        width: 320,
        margin: 0,
        errorCorrectionLevel: 'M',
        color: { dark: '#111111', light: '#ffffff' },
      });
    } catch {
      // Leave empty when the value cannot be encoded.
    }
  }
  return next;
}

// ----------------------------------------------------------------------

function LabelFace({
  part,
  format,
  showImage,
  codeUrl,
}: {
  part: SparePartItem;
  format: LabelFormat;
  showImage: boolean;
  codeUrl?: string;
}) {
  const hasImage = showImage && Boolean(part.imageUrl);
  const isQr = format === 'qrcode';
  const value = labelValueFor(part);
  const textLeft = hasImage ? 160 : 24;
  const qrReserve = isQr ? 176 : 0;
  const contentWidth = LABEL_WIDTH_PX - textLeft - 24 - qrReserve;

  return (
    <Box
      sx={{
        position: 'relative',
        width: LABEL_WIDTH_PX,
        height: LABEL_HEIGHT_PX,
        flexShrink: 0,
        overflow: 'hidden',
        bgcolor: '#ffffff',
        color: '#111111',
        boxSizing: 'border-box',
      }}
    >
      {hasImage && (
        <Box
          component="img"
          src={part.imageUrl}
          alt={part.name}
          sx={{
            position: 'absolute',
            left: 24,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 120,
            height: 120,
            objectFit: 'cover',
            borderRadius: '6px',
            border: '1px solid #d9dfdb',
            bgcolor: '#ffffff',
          }}
        />
      )}

      <Box
        sx={{
          position: 'absolute',
          left: textLeft,
          top: 20,
          bottom: 20,
          width: contentWidth,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            component="div"
            sx={{
              fontSize: 27,
              fontWeight: 800,
              lineHeight: 1.12,
              color: '#111111',
              letterSpacing: '-0.01em',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {part.name}
          </Typography>
          <Typography
            component="div"
            sx={{
              mt: 0.75,
              fontSize: 17,
              lineHeight: 1.25,
              color: '#374151',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {part.code} · {part.unit}
            {part.storageLocation ? ` · ${part.storageLocation}` : ''}
          </Typography>
        </Box>

        {!isQr && (
          <Box>
            {codeUrl ? (
              <Box
                component="img"
                src={codeUrl}
                alt={`บาร์โค้ด ${value}`}
                sx={{
                  display: 'block',
                  height: 94,
                  maxWidth: '100%',
                  objectFit: 'contain',
                  objectPosition: 'left center',
                }}
              />
            ) : (
              <Box sx={{ width: 200, height: 94, borderRadius: '4px', bgcolor: '#f1f3f2' }} />
            )}
            <Typography
              component="div"
              sx={{
                mt: 0.25,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                fontSize: 21,
                fontWeight: 700,
                lineHeight: 1.1,
                letterSpacing: '1.5px',
                color: '#111111',
              }}
            >
              {value}
            </Typography>
          </Box>
        )}

        {isQr && (
          <Typography
            component="div"
            sx={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              fontSize: 22,
              fontWeight: 700,
              lineHeight: 1.15,
              letterSpacing: '1.2px',
              color: '#111111',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {value}
          </Typography>
        )}
      </Box>

      {isQr && (
        <Box
          sx={{
            position: 'absolute',
            right: 24,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 144,
            height: 144,
          }}
        >
          {codeUrl ? (
            <Box
              component="img"
              src={codeUrl}
              alt={`QR Code ${value}`}
              sx={{ display: 'block', width: '100%', height: '100%' }}
            />
          ) : (
            <Box sx={{ width: '100%', height: '100%', borderRadius: '4px', bgcolor: '#f1f3f2' }} />
          )}
        </Box>
      )}
    </Box>
  );
}

function ScaledLabelPreview({ children }: { children: React.ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const update = () => setScale(el.clientWidth / LABEL_WIDTH_PX);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Box
      ref={wrapRef}
      sx={{
        width: '100%',
        maxWidth: 390,
        aspectRatio: `${LABEL_WIDTH_PX} / ${LABEL_HEIGHT_PX}`,
        position: 'relative',
        overflow: 'hidden',
        bgcolor: '#ffffff',
        border: `1px solid ${MC_COLORS.cardBorder}`,
        borderRadius: '6px',
        boxShadow: '0 2px 8px rgba(10, 48, 28, 0.06)',
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: LABEL_WIDTH_PX,
          height: LABEL_HEIGHT_PX,
          transformOrigin: 'top left',
          transform: `scale(${scale})`,
          visibility: scale ? 'visible' : 'hidden',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

// ----------------------------------------------------------------------

export function SparePartPrintPanel({
  parts,
  onToast,
}: {
  parts: SparePartItem[];
  onToast: (message: McToastMessage) => void;
}) {
  const [format, setFormat] = useState<LabelFormat>('code128');
  const [sizeId, setSizeId] = useState<LabelSizeId>('80x33');
  const [copies, setCopies] = useState('1');
  const [showImage, setShowImage] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [assets, setAssets] = useState<LabelAssets>({});
  const [generating, setGenerating] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<{
    url: string;
    fileName: string;
    count: number;
  } | null>(null);
  const pdfUrlRef = useRef<string | null>(null);

  const sizeOption = LABEL_SIZES.find((item) => item.id === sizeId) ?? LABEL_SIZES[0];
  const formatMeta = LABEL_FORMATS.find((item) => item.value === format) ?? LABEL_FORMATS[0];

  const copiesNum = useMemo(() => {
    const parsed = Math.floor(Number(copies));
    if (!Number.isFinite(parsed) || parsed < 1) return 1;
    return Math.min(parsed, 99);
  }, [copies]);

  const filteredParts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return parts;
    return parts.filter(
      (part) =>
        part.name.toLowerCase().includes(q) ||
        part.code.toLowerCase().includes(q) ||
        (part.barcode || '').toLowerCase().includes(q)
    );
  }, [parts, search]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedParts = useMemo(
    () => parts.filter((part) => selectedSet.has(part.id)),
    [parts, selectedSet]
  );

  const totalLabels = selectedParts.length * copiesNum;

  const previewLabels = useMemo(() => {
    const entries: LabelEntry[] = [];
    selectedParts.forEach((part) => {
      for (let copyIndex = 0; copyIndex < copiesNum; copyIndex += 1) {
        entries.push({ part, copyIndex });
      }
    });
    return entries;
  }, [selectedParts, copiesNum]);

  useEffect(() => {
    let cancelled = false;
    if (selectedParts.length === 0) {
      setAssets({});
      return undefined;
    }
    setAssets({});
    buildLabelAssets(selectedParts, format)
      .then((next) => {
        if (!cancelled) setAssets(next);
      })
      .catch(() => {
        if (!cancelled) setAssets({});
      });
    return () => {
      cancelled = true;
    };
  }, [selectedParts, format]);

  useEffect(
    () => () => {
      if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
    },
    []
  );

  const closePdfPreview = useCallback(() => {
    setPdfPreview(null);
    if (pdfUrlRef.current) {
      URL.revokeObjectURL(pdfUrlRef.current);
      pdfUrlRef.current = null;
    }
  }, []);

  const togglePart = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectFiltered = () => {
    if (filteredParts.length === 0) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredParts.forEach((part) => next.add(part.id));
      return Array.from(next);
    });
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const handleCopiesChange = (value: string) => {
    setCopies(value.replace(/[^\d]/g, ''));
  };

  const handleCopiesBlur = () => {
    if (!copies || Number(copies) < 1) setCopies('1');
    else if (Number(copies) > 99) setCopies('99');
  };

  const handleShowPreview = async () => {
    if (generating) return;
    if (selectedParts.length === 0) {
      onToast(toastWarning('กรุณาเลือกสินค้าที่ต้องการพิมพ์ฉลาก'));
      return;
    }
    if (totalLabels > MAX_LABELS_PER_BATCH) {
      onToast(toastWarning(`จำนวนฉลากรวมต้องไม่เกิน ${MAX_LABELS_PER_BATCH} ฉลากต่อครั้ง`));
      return;
    }

    setGenerating(true);
    try {
      const nextAssets = await buildLabelAssets(selectedParts, format);
      const entries: LabelEntry[] = [];
      selectedParts.forEach((part) => {
        for (let copyIndex = 0; copyIndex < copiesNum; copyIndex += 1) {
          entries.push({ part, copyIndex });
        }
      });

      const { root, cleanup } = await mountHidden(
        <Box sx={{ width: LABEL_WIDTH_PX, bgcolor: '#ffffff' }}>
          {entries.map((entry, index) => (
            <Box
              key={`${entry.part.id}-${entry.copyIndex}-${index}`}
              data-label-page
              sx={{
                width: LABEL_WIDTH_PX,
                height: LABEL_HEIGHT_PX,
                overflow: 'hidden',
                bgcolor: '#ffffff',
              }}
            >
              <LabelFace
                part={entry.part}
                format={format}
                showImage={showImage}
                codeUrl={nextAssets[entry.part.id]}
              />
            </Box>
          ))}
        </Box>,
        LABEL_WIDTH_PX
      );

      let blob: Blob;
      try {
        const [{ domToPng }, { jsPDF }] = await Promise.all([
          import('modern-screenshot'),
          import('jspdf'),
        ]);
        const pdf = new jsPDF({
          unit: 'mm',
          format: [sizeOption.widthMm, sizeOption.heightMm],
          orientation: 'landscape',
          compress: true,
        });
        const pages = Array.from(root.querySelectorAll<HTMLElement>('[data-label-page]'));
        for (let i = 0; i < pages.length; i += 1) {
          const dataUrl = await domToPng(pages[i], {
            width: LABEL_WIDTH_PX,
            height: LABEL_HEIGHT_PX,
            scale: 2,
            backgroundColor: '#ffffff',
          });
          if (i > 0) {
            pdf.addPage([sizeOption.widthMm, sizeOption.heightMm], 'landscape');
          }
          pdf.addImage(
            dataUrl,
            'PNG',
            0,
            0,
            sizeOption.widthMm,
            sizeOption.heightMm,
            undefined,
            'FAST'
          );
        }
        blob = pdf.output('blob');
      } finally {
        cleanup();
      }

      if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
      const url = URL.createObjectURL(blob);
      pdfUrlRef.current = url;
      setPdfPreview({
        url,
        fileName: `spare-part-labels_${format}_${totalLabels}labels.pdf`,
        count: totalLabels,
      });
    } catch (err) {
      onToast(toastError(err instanceof Error ? `สร้าง PDF ไม่สำเร็จ: ${err.message}` : 'สร้าง PDF ไม่สำเร็จ'));
    } finally {
      setGenerating(false);
    }
  };

  const hasProductImage = showImage && selectedParts.some((part) => Boolean(part.imageUrl));

  const previewSummary = `${selectedParts.length} สินค้า · ${copiesNum} ฉลาก/สินค้า · รวม ${totalLabels} ฉลาก · ${
    hasProductImage ? 'มีรูปสินค้า' : 'ไม่มีรูปสินค้า'
  }`;

  const visiblePreviewLabels = previewLabels.slice(0, MAX_PREVIEW_LABELS);

  return (
    <>
      {/* Print settings card */}
      <Box sx={{ ...mcCardSx, p: { xs: 2.25, md: 3 }, mb: 2.5 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
          spacing={2}
        >
          <Box>
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                px: 1.4,
                py: 0.45,
                borderRadius: 99,
                bgcolor: '#eef7f1',
                border: `1px solid ${MC_COLORS.greenBorder}`,
                color: MC_COLORS.greenText,
                fontSize: 11.5,
                fontWeight: 800,
                letterSpacing: '0.02em',
                mb: 1,
              }}
            >
              ZEBRA ZD230 · PDF LABEL
            </Box>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>
              พิมพ์บาร์โค้ด / QR Code
            </Typography>
            <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary, mt: 0.5 }}>
              เลือกสินค้าและจำนวนฉลาก ตรวจตัวอย่าง PDF แล้วจึงสั่งพิมพ์ผ่าน Zebra ZD230
            </Typography>
          </Box>

          <Button
            variant="contained"
            disabled={selectedParts.length === 0 || generating}
            startIcon={<Iconify icon="solar:printer-minimalistic-bold" width={18} />}
            onClick={handleShowPreview}
            sx={{
              ...mcPrimaryBtnSx,
              whiteSpace: 'nowrap',
              alignSelf: { xs: 'stretch', md: 'center' },
              '&.Mui-disabled': { bgcolor: '#b7c1bb', color: '#ffffff' },
            }}
          >
            {generating ? 'กำลังสร้าง PDF...' : 'แสดงตัวอย่างก่อนพิมพ์'}
          </Button>
        </Stack>

        <Grid container spacing={2} sx={{ mt: 1.75 }}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Typography variant="caption" sx={FIELD_LABEL_SX}>
              รูปแบบฉลาก
            </Typography>
            <Select
              fullWidth
              size="small"
              value={format}
              onChange={(e) => setFormat(e.target.value as LabelFormat)}
              sx={{ borderRadius: '10px', bgcolor: '#ffffff' }}
            >
              {LABEL_FORMATS.map((item) => (
                <MenuItem key={item.value} value={item.value}>
                  {item.label}
                </MenuItem>
              ))}
            </Select>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Typography variant="caption" sx={FIELD_LABEL_SX}>
              ขนาดฉลาก
            </Typography>
            <Select
              fullWidth
              size="small"
              value={sizeId}
              onChange={(e) => setSizeId(e.target.value as LabelSizeId)}
              sx={{ borderRadius: '10px', bgcolor: '#ffffff' }}
            >
              {LABEL_SIZES.map((item) => (
                <MenuItem key={item.id} value={item.id}>
                  {item.label}
                </MenuItem>
              ))}
            </Select>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Typography variant="caption" sx={FIELD_LABEL_SX}>
              จำนวนฉลากต่อสินค้า
            </Typography>
            <TextField
              fullWidth
              size="small"
              type="number"
              inputProps={{ min: 1, max: 99, step: 1 }}
              value={copies}
              onChange={(e) => handleCopiesChange(e.target.value)}
              onBlur={handleCopiesBlur}
              sx={FIELD_INPUT_SX}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }} sx={{ display: 'flex' }}>
            <Box
              component="label"
              sx={{
                flex: 1,
                minHeight: 68,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                px: 1.5,
                py: 1,
                borderRadius: '10px',
                border: `1px solid ${MC_COLORS.cardBorder}`,
                bgcolor: '#f9fbfa',
                cursor: 'pointer',
              }}
            >
              <Checkbox
                checked={showImage}
                onChange={(e) => setShowImage(e.target.checked)}
                sx={{
                  p: 0.25,
                  color: '#b8c6bf',
                  '&.Mui-checked': { color: MC_COLORS.greenPrimary },
                }}
              />
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    fontWeight: 800,
                    fontSize: 13,
                    lineHeight: 1.3,
                    color: MC_COLORS.textPrimary,
                  }}
                >
                  แสดงรูปสินค้าในฉลาก
                </Typography>
                <Typography
                  sx={{
                    fontSize: 11.5,
                    lineHeight: 1.4,
                    color: MC_COLORS.textSecondary,
                  }}
                >
                  ติ๊กเพื่อใช้รูปตัวอย่างสินค้า
                </Typography>
              </Box>
            </Box>
          </Grid>
        </Grid>

        <Box
          sx={{
            mt: 2,
            px: 2,
            py: 1.25,
            borderRadius: '10px',
            bgcolor: MC_COLORS.yellowSoft,
            border: '1px solid #efd98f',
          }}
        >
          <Typography
            sx={{
              fontWeight: 800,
              fontSize: 12.5,
              color: MC_COLORS.yellowText,
              lineHeight: 1.5,
            }}
          >
            โปรไฟล์ Zebra ZD230 · Portrait เสมอ · ยกฉลากขึ้น 3 มม.
          </Typography>
          <Typography
            sx={{
              fontSize: 11.5,
              color: '#8a7433',
              lineHeight: 1.6,
              mt: 0.25,
            }}
          >
            PDF กำหนด Orientation เป็น Portrait อัตโนมัติ กระดาษจริงกว้าง 80 × 33 มม. และพิมพ์แบบ
            Actual size / 100% หากไดรเวอร์จำค่าเดิม ให้ตรวจ Orientation เป็น Portrait ก่อนกด Print
          </Typography>
        </Box>
      </Box>

      {/* Product picker card */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden', mb: 2.5 }}>
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          spacing={1.5}
          alignItems={{ lg: 'center' }}
          sx={{ p: 2 }}
        >
          <TextField
            size="small"
            fullWidth
            placeholder="ค้นหาชื่อสินค้า รหัสสินค้า หรือบาร์โค้ด"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{
              flex: 1,
              '& .MuiOutlinedInput-root': {
                borderRadius: '10px',
                height: 46,
                bgcolor: '#ffffff',
              },
            }}
          />
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Button
              variant="outlined"
              disabled={filteredParts.length === 0}
              onClick={handleSelectFiltered}
              sx={TOOLBAR_BTN_SX}
            >
              เลือกผลลัพธ์ทั้งหมด
            </Button>
            <Button
              variant="outlined"
              disabled={selectedParts.length === 0}
              onClick={handleClearSelection}
              sx={TOOLBAR_BTN_SX}
            >
              ล้างที่เลือก
            </Button>
            <Typography
              variant="caption"
              sx={{
                ml: 0.5,
                whiteSpace: 'nowrap',
                fontWeight: 600,
                color: MC_COLORS.textSecondary,
                fontSize: 12.5,
              }}
            >
              เลือกแล้ว {selectedParts.length} รายการ
            </Typography>
          </Stack>
        </Stack>

        <Box sx={{ borderTop: `1px solid ${MC_COLORS.cardBorder}` }}>
          {filteredParts.length === 0 ? (
            <Box sx={{ py: 6, px: 2, textAlign: 'center' }}>
              <Typography sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
                ไม่พบสินค้า
              </Typography>
              <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary, mt: 0.75 }}>
                ลองค้นหาด้วยชื่อ รหัสสินค้า หรือบาร์โค้ดอื่น
              </Typography>
            </Box>
          ) : (
            <Box sx={{ maxHeight: 360, overflowY: 'auto' }}>
              {filteredParts.map((part) => {
                const checked = selectedSet.has(part.id);
                return (
                  <Box
                    key={part.id}
                    component="label"
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      px: { xs: 2, md: 2.5 },
                      py: 1.35,
                      borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                      bgcolor: checked ? '#f6fbf8' : '#ffffff',
                      cursor: 'pointer',
                      transition: 'background-color 0.15s ease',
                      '&:last-of-type': { borderBottom: 0 },
                      '&:hover': { bgcolor: checked ? '#f1f9f4' : '#f9fbfa' },
                    }}
                  >
                    <Checkbox
                      checked={checked}
                      onChange={() => togglePart(part.id)}
                      sx={{
                        p: 0.25,
                        color: '#b8c6bf',
                        '&.Mui-checked': { color: MC_COLORS.greenPrimary },
                      }}
                    />
                    {part.imageUrl ? (
                      <Box
                        component="img"
                        src={part.imageUrl}
                        alt={part.name}
                        sx={{
                          width: 42,
                          height: 42,
                          borderRadius: '9px',
                          objectFit: 'cover',
                          border: `1px solid ${MC_COLORS.cardBorder}`,
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <Box
                        sx={{
                          width: 42,
                          height: 42,
                          borderRadius: '9px',
                          bgcolor: MC_COLORS.greenSoft,
                          color: MC_COLORS.greenText,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Iconify icon="solar:box-minimalistic-bold" width={20} />
                      </Box>
                    )}
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography
                        sx={{
                          fontWeight: 700,
                          fontSize: 13.5,
                          color: MC_COLORS.textPrimary,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {part.name}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          display: 'block',
                          color: MC_COLORS.textSecondary,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {part.code} · {part.barcode || '-'} · หน่วย {part.unit}
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        px: 1.25,
                        py: 0.3,
                        borderRadius: 99,
                        bgcolor: '#eef7f2',
                        color: MC_COLORS.greenText,
                        fontSize: 11.5,
                        fontWeight: 800,
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      คงเหลือ {part.stockQty}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          )}
        </Box>
      </Box>

      {/* Preview card */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="flex-start"
          spacing={2}
          sx={{ p: 2.5, flexWrap: 'wrap' }}
        >
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
              ตัวอย่างฉลากก่อนพิมพ์
            </Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              {previewSummary}
            </Typography>
          </Box>
          <Box
            sx={{
              px: 1.5,
              py: 0.6,
              borderRadius: '8px',
              bgcolor: '#eef7f2',
              color: MC_COLORS.greenText,
              fontWeight: 800,
              fontSize: 12,
              whiteSpace: 'nowrap',
            }}
          >
            {formatMeta.badge} · {sizeOption.shortLabel}
          </Box>
        </Stack>

        <Box
          sx={{
            borderTop: `1px solid ${MC_COLORS.cardBorder}`,
            bgcolor: '#f1f5f2',
            minHeight: 220,
            p: { xs: 2, md: 2.5 },
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {selectedParts.length === 0 ? (
            <Typography sx={{ color: MC_COLORS.textSecondary, fontSize: 13 }}>
              เลือกสินค้าจากรายการด้านบนเพื่อสร้างตัวอย่างฉลาก
            </Typography>
          ) : (
            <Box sx={{ width: '100%' }}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
                  gap: 2,
                  justifyItems: 'center',
                  alignItems: 'start',
                  maxHeight: 560,
                  overflowY: 'auto',
                  p: 0.25,
                }}
              >
                {visiblePreviewLabels.map((entry, index) => (
                  <ScaledLabelPreview key={`${entry.part.id}-${entry.copyIndex}-${index}`}>
                    <LabelFace
                      part={entry.part}
                      format={format}
                      showImage={showImage}
                      codeUrl={assets[entry.part.id]}
                    />
                  </ScaledLabelPreview>
                ))}
              </Box>
              {previewLabels.length > MAX_PREVIEW_LABELS && (
                <Typography
                  variant="caption"
                  sx={{
                    display: 'block',
                    textAlign: 'center',
                    color: MC_COLORS.textSecondary,
                    mt: 1.5,
                  }}
                >
                  แสดงตัวอย่าง {MAX_PREVIEW_LABELS} จาก {previewLabels.length} ฉลาก · PDF
                  จะมีครบทุกฉลาก
                </Typography>
              )}
            </Box>
          )}
        </Box>
      </Box>

      <Dialog open={Boolean(pdfPreview)} onClose={closePdfPreview} maxWidth="md" fullWidth>
        <DialogTitle
          sx={{
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            flexWrap: 'wrap',
          }}
        >
          <Box component="span">ตัวอย่างฉลากก่อนพิมพ์</Box>
          {pdfPreview && (
            <Typography component="span" variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              {sizeOption.shortLabel} · {pdfPreview.count} ฉลาก
            </Typography>
          )}
        </DialogTitle>
        <DialogContent dividers sx={{ p: 0, bgcolor: '#eef2ef' }}>
          {pdfPreview && (
            <Box
              component="iframe"
              title="ตัวอย่างฉลาก PDF"
              src={pdfPreview.url}
              sx={{
                display: 'block',
                width: '100%',
                height: { xs: '58vh', sm: '70vh' },
                border: 0,
                bgcolor: '#ffffff',
              }}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: 'wrap' }}>
          <Button onClick={closePdfPreview} sx={mcOutlinedBtnSx}>
            ปิด
          </Button>
          {pdfPreview && (
            <Button
              component="a"
              href={pdfPreview.url}
              download={pdfPreview.fileName}
              startIcon={<Iconify icon="solar:download-bold" width={18} />}
              sx={mcOutlinedBtnSx}
            >
              ดาวน์โหลด PDF
            </Button>
          )}
          {pdfPreview && (
            <Button
              component="a"
              href={pdfPreview.url}
              target="_blank"
              rel="noopener noreferrer"
              variant="contained"
              startIcon={<Iconify icon="solar:printer-minimalistic-bold" width={18} />}
              sx={mcPrimaryBtnSx}
            >
              เปิด / พิมพ์ PDF
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
