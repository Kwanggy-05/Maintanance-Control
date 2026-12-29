'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { BranchTransferItemView, BranchTransferDetailView } from '../types';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import { DataGrid } from '@mui/x-data-grid';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import CircularProgress from '@mui/material/CircularProgress';

import { Iconify } from 'src/components/iconify';

import { getStockTransferDetail } from '../api-client';
import { ImagePreviewDialog, type ImagePreviewTarget } from './image-preview';
import {
  MC_COLORS,
  mcDataGridSx,
  mcDataGridLocaleText,
} from '../theme';

// ----------------------------------------------------------------------

const MODE_LABEL: Record<BranchTransferDetailView['mode'], string> = {
  branch: 'จ่ายสาขา',
  loan: 'ยืมทดสอบ',
  assembly: 'นำไปประกอบ',
};

const STATUS_LABEL: Record<BranchTransferDetailView['status'], string> = {
  draft: 'ฉบับร่าง',
  confirmed: 'ยืนยันแล้ว',
  cancelled: 'ยกเลิกแล้ว',
};

const formatBaht = (value: number) =>
  value.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const itemColumns: GridColDef<BranchTransferItemView>[] = [
  {
    field: 'partCode',
    headerName: 'รหัส',
    flex: 0.9,
    minWidth: 96,
    renderCell: ({ row }) => (
      <Typography sx={{ fontWeight: 700 }}>{row.partCode}</Typography>
    ),
  },
  { field: 'partName', headerName: 'ชื่ออะไหล่', flex: 1.8, minWidth: 160 },
  { field: 'barcode', headerName: 'บาร์โค้ด', flex: 1.1, minWidth: 120 },
  {
    field: 'qty',
    headerName: 'จำนวน',
    flex: 0.6,
    minWidth: 72,
    align: 'right',
    headerAlign: 'right',
  },
  { field: 'unit', headerName: 'หน่วย', flex: 0.5, minWidth: 64 },
  {
    field: 'unitCost',
    headerName: 'ต้นทุน/หน่วย',
    flex: 0.8,
    minWidth: 100,
    align: 'right',
    headerAlign: 'right',
    valueFormatter: (value: number) => formatBaht(value),
  },
  {
    field: 'amount',
    headerName: 'รวม',
    flex: 0.8,
    minWidth: 96,
    align: 'right',
    headerAlign: 'right',
    renderCell: ({ row }) => (
      <Typography sx={{ fontWeight: 700 }}>{formatBaht(row.amount)}</Typography>
    ),
  },
];

type Props = {
  docNo: string | null;
  onClose: () => void;
};

export function BranchTransferDetailDialog({ docNo, onClose }: Props) {
  const [detail, setDetail] = useState<BranchTransferDetailView | null>(null);
  const [error, setError] = useState('');
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  useEffect(() => {
    setPreviewIndex(null);
    if (!docNo) {
      setDetail(null);
      setError('');
      return () => {};
    }
    let cancelled = false;
    setDetail(null);
    setError('');
    getStockTransferDetail(docNo)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'โหลดรายละเอียดเอกสารไม่สำเร็จ');
      });
    return () => {
      cancelled = true;
    };
  }, [docNo]);

  if (!docNo) return null;

  const info = detail
    ? [
        { label: 'รูปแบบ', value: MODE_LABEL[detail.mode] },
        { label: 'สถานะ', value: STATUS_LABEL[detail.status] },
        { label: 'วันที่นำออก', value: detail.transferAt },
        { label: 'สาขาต้นทาง', value: detail.sourceBranchName },
        { label: 'ปลายทาง', value: detail.destBranchName },
        { label: 'ที่อยู่ต้นทาง', value: detail.sourceAddress || '-' },
        { label: 'ผู้คีย์', value: detail.keyerName || '-' },
        { label: 'ผู้จัดส่งออก', value: detail.senderName || '-' },
        { label: 'ผู้รับสินค้าปลายทาง', value: detail.receiverName || '-' },
        { label: 'หมายเหตุ', value: detail.note || '-' },
      ]
    : [];

  const signatures = detail
    ? [
        { label: 'ลายเซ็นผู้คีย์โอนออก', url: detail.signatures.keyerUrl },
        { label: 'ลายเซ็นผู้จัดส่งออก', url: detail.signatures.senderUrl },
        { label: 'ลายเซ็นผู้รับสินค้าปลายทาง', url: detail.signatures.receiverUrl },
      ]
    : [];

  const evidencePreviewItems: ImagePreviewTarget[] = (detail?.evidence ?? []).map((photo) => ({
    kind: 'url',
    url: photo.url,
    title: photo.fileName || 'รูปหลักฐานการส่งออก',
  }));
  const previewTarget = previewIndex !== null ? evidencePreviewItems[previewIndex] : undefined;
  const hasMultipleEvidence = evidencePreviewItems.length > 1;
  const moveEvidencePreview = (delta: number) => {
    setPreviewIndex((current) =>
      current === null
        ? null
        : (current + delta + evidencePreviewItems.length) % evidencePreviewItems.length
    );
  };

  return (
    <>
    <Dialog
      open
      onClose={onClose}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            width: 960,
            maxWidth: 'calc(100vw - 32px)',
            borderRadius: '18px',
          },
        },
      }}
    >
      <DialogTitle
        component="div"
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          px: { xs: 2.5, sm: 3.5 },
          pt: 3,
          pb: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" sx={{ fontWeight: 800, color: MC_COLORS.greenText }}>
            รายละเอียดเอกสารโอนออก
          </Typography>
          <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
            {docNo}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose} aria-label="ปิดรายละเอียด">
          <Iconify icon="mingcute:close-line" width={20} />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ px: { xs: 2.5, sm: 3.5 }, py: 2.5 }}>
        {error ? (
          <Alert severity="error">{error}</Alert>
        ) : !detail ? (
          <Stack alignItems="center" spacing={1.5} sx={{ py: 6 }}>
            <CircularProgress size={28} />
            <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
              กำลังโหลดรายละเอียด...
            </Typography>
          </Stack>
        ) : (
          <Box sx={{ bgcolor: MC_COLORS.surfaceTint, borderRadius: '14px', p: { xs: 2, sm: 2.5 } }}>
            <Grid container spacing={1.5}>
              {info.map((row) => (
                <Grid key={row.label} size={{ xs: 12, sm: 6, md: 4 }}>
                  <Box
                    sx={{
                      height: '100%',
                      p: 1.5,
                      borderRadius: '12px',
                      border: `1px solid ${MC_COLORS.cardBorder}`,
                      bgcolor: '#ffffff',
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{ color: MC_COLORS.textSecondary, fontWeight: 700, display: 'block' }}
                    >
                      {row.label}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 700, color: MC_COLORS.textPrimary, mt: 0.25, wordBreak: 'break-word' }}
                    >
                      {row.value}
                    </Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>

            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{
                mt: 1.5,
                px: 2,
                py: 1.5,
                borderRadius: '12px',
                bgcolor: MC_COLORS.yellowSoft,
                border: `1px solid ${MC_COLORS.yellowBorder}`,
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 700, color: MC_COLORS.yellowText }}>
                รวม {detail.totalQty} หน่วย
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.yellowText }}>
                {formatBaht(detail.totalAmount)} บาท
              </Typography>
            </Stack>

            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 2.5, mb: 1 }}>
              รายการอะไหล่
            </Typography>
            <Box
              sx={{
                borderRadius: '12px',
                border: `1px solid ${MC_COLORS.cardBorder}`,
                overflow: 'hidden',
                bgcolor: '#ffffff',
              }}
            >
              <DataGrid
                rows={detail.items}
                columns={itemColumns}
                getRowId={(row) => row.id}
                autoHeight
                disableRowSelectionOnClick
                showToolbar={false}
                hideFooter
                rowHeight={48}
                columnHeaderHeight={44}
                sx={mcDataGridSx}
                localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ไม่มีรายการอะไหล่' }}
              />
            </Box>

            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 2.5, mb: 1 }}>
              รูปหลักฐานการส่งออก ({detail.evidence.length} รูป)
            </Typography>
            {detail.evidence.length === 0 ? (
              <Box
                sx={{
                  py: 2,
                  px: 2,
                  borderRadius: '12px',
                  bgcolor: '#ffffff',
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                  textAlign: 'center',
                }}
              >
                <Typography variant="body2" sx={{ color: MC_COLORS.textMuted }}>
                  ไม่มีรูปหลักฐานการส่งออก
                </Typography>
              </Box>
            ) : (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
                  gap: 1.5,
                }}
              >
                {detail.evidence.map((photo, index) => (
                  <Box
                    key={photo.id}
                    component="button"
                    type="button"
                    onClick={() => setPreviewIndex(index)}
                    aria-label={`ดูตัวอย่าง${photo.fileName || 'รูปหลักฐานการส่งออก'}`}
                    sx={{
                      display: 'block',
                      width: '100%',
                      p: 0,
                      borderRadius: '12px',
                      border: `1px solid ${MC_COLORS.cardBorder}`,
                      bgcolor: '#ffffff',
                      overflow: 'hidden',
                      textAlign: 'left',
                      font: 'inherit',
                      cursor: 'zoom-in',
                      '&:hover': { borderColor: MC_COLORS.greenMid },
                    }}
                  >
                    <Box
                      component="img"
                      src={photo.url}
                      alt={photo.fileName || 'รูปหลักฐานการส่งออก'}
                      sx={{ display: 'block', width: '100%', height: 150, objectFit: 'cover', bgcolor: '#f3f6f4' }}
                    />
                    <Typography
                      variant="caption"
                      noWrap
                      title={photo.fileName}
                      sx={{ display: 'block', px: 1.25, py: 0.75, color: MC_COLORS.textSecondary }}
                    >
                      {photo.fileName || 'เปิดดูรูปเต็ม'}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}

            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 2.5, mb: 1 }}>
              ลายเซ็นในเอกสาร
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
                gap: 1.5,
              }}
            >
              {signatures.map((sig) => (
                <Box
                  key={sig.label}
                  sx={{
                    p: 1.5,
                    borderRadius: '12px',
                    border: `1px solid ${MC_COLORS.cardBorder}`,
                    bgcolor: '#ffffff',
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{ color: MC_COLORS.textSecondary, fontWeight: 700, display: 'block', mb: 1 }}
                  >
                    {sig.label}
                  </Typography>
                  {sig.url ? (
                    <Box
                      component="a"
                      href={sig.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      sx={{ display: 'block' }}
                    >
                      <Box
                        component="img"
                        src={sig.url}
                        alt={sig.label}
                        sx={{
                          display: 'block',
                          width: '100%',
                          height: 90,
                          objectFit: 'contain',
                          borderRadius: '8px',
                          border: `1px solid ${MC_COLORS.cardBorder}`,
                          bgcolor: '#ffffff',
                        }}
                      />
                    </Box>
                  ) : (
                    <Typography variant="body2" sx={{ color: MC_COLORS.textMuted }}>
                      ไม่ได้แนบลายเซ็น
                    </Typography>
                  )}
                </Box>
              ))}
            </Box>
          </Box>
        )}
      </DialogContent>
    </Dialog>
    <ImagePreviewDialog
      target={previewTarget ?? null}
      onClose={() => setPreviewIndex(null)}
      onPrev={hasMultipleEvidence ? () => moveEvidencePreview(-1) : undefined}
      onNext={hasMultipleEvidence ? () => moveEvidencePreview(1) : undefined}
      positionLabel={
        hasMultipleEvidence && previewIndex !== null
          ? `${previewIndex + 1} / ${evidencePreviewItems.length}`
          : undefined
      }
    />
    </>
  );
}
