'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { SparePartItem } from '../mock-data';
import type { StockReportRow, StockReportData, StockReportFilters } from '../types';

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

import { Iconify } from 'src/components/iconify';

import { fetchStockReport } from '../api-client';
import { MC_COLORS, mcDataGridSx, mcDataGridLocaleText } from '../theme';

// ----------------------------------------------------------------------

const formatBaht = (value: number) =>
  value.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatDate = (iso: string) => {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${Number(year) + 543}`;
};

/** Only transfer documents (BI-...) have a full document to open. */
const isTransferDocNo = (refDoc: string) => refDoc.startsWith('BI-');

const ALL_HISTORY = { period: 'custom', from: '2000-01-01' } as const;

const historyColumns: GridColDef<StockReportRow>[] = [
  { field: 'date', headerName: 'วันที่-เวลา', flex: 1.1, minWidth: 126 },
  { field: 'movementType', headerName: 'ประเภท', flex: 0.9, minWidth: 96 },
  {
    field: 'before',
    headerName: 'สต๊อกเดิม',
    flex: 0.7,
    minWidth: 80,
    align: 'right',
    headerAlign: 'right',
    valueGetter: (_, row) => row.balance - row.change,
  },
  {
    field: 'change',
    headerName: 'จำนวน',
    flex: 0.7,
    minWidth: 76,
    align: 'right',
    headerAlign: 'right',
    renderCell: ({ row }) => (
      <Typography
        variant="body2"
        sx={{ fontWeight: 700, color: row.change < 0 ? MC_COLORS.orange : MC_COLORS.success }}
      >
        {row.change > 0 ? `+${row.change}` : row.change}
      </Typography>
    ),
  },
  {
    field: 'balance',
    headerName: 'คงเหลือ',
    flex: 0.7,
    minWidth: 76,
    align: 'right',
    headerAlign: 'right',
  },
  {
    field: 'refDoc',
    headerName: 'เอกสารอ้างอิง',
    flex: 1.1,
    minWidth: 136,
    renderCell: ({ row }) =>
      isTransferDocNo(row.refDoc) ? (
        <Typography
          variant="body2"
          sx={{ fontWeight: 700, color: MC_COLORS.greenMid, textDecoration: 'underline' }}
        >
          {row.refDoc}
        </Typography>
      ) : (
        row.refDoc
      ),
  },
  { field: 'actor', headerName: 'ผู้ดำเนินการ', flex: 0.9, minWidth: 96 },
];

type Props = {
  part: SparePartItem;
  /** Leave out to show the whole history. */
  range?: Omit<StockReportFilters, 'tab' | 'search'>;
  onClose: () => void;
  onOpenDoc: (docNo: string) => void;
};

export function StockPartDetailDialog({ part, range, onClose, onOpenDoc }: Props) {
  const [history, setHistory] = useState<StockReportData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setHistory(null);
    setError('');
    fetchStockReport({ ...(range ?? ALL_HISTORY), tab: 'move', search: part.code })
      .then((res) => {
        if (!cancelled) setHistory(res);
      })
      .catch(() => {
        if (!cancelled) setError('โหลดประวัติรับเข้า-จ่ายออกไม่สำเร็จ');
      });
    return () => {
      cancelled = true;
    };
  }, [part.code, range]);

  const openDoc = (row: StockReportRow) => {
    if (isTransferDocNo(row.refDoc)) onOpenDoc(row.refDoc);
  };

  const info = [
    { label: 'ชื่ออะไหล่', value: part.name },
    { label: 'หมวด', value: part.category || '-' },
    { label: 'บาร์โค้ด', value: part.barcode || '-' },
    { label: 'ที่เก็บ', value: part.storageLocation || '-' },
    { label: 'ผู้ขาย', value: part.supplierName || '-' },
    { label: 'เกณฑ์ขั้นต่ำ', value: `${part.reorderPoint} ${part.unit}` },
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidth="md"
      fullWidth
      aria-labelledby="stock-part-detail-title"
      slotProps={{
        paper: { sx: { width: 960, maxWidth: 'calc(100vw - 32px)', borderRadius: '18px' } },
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
            รายละเอียดอะไหล่
          </Typography>
          <Typography
            id="stock-part-detail-title"
            variant="h6"
            sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}
          >
            {part.code}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose} aria-label="ปิดรายละเอียด">
          <Iconify icon="mingcute:close-line" width={20} />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ px: { xs: 2.5, sm: 3.5 }, py: 2.5 }}>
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
              คงเหลือปัจจุบัน {part.stockQty.toLocaleString()} {part.unit}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.yellowText }}>
              {formatBaht(part.stockQty * part.costPerUnit)} บาท
            </Typography>
          </Stack>

          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 2.5, mb: 1 }}>
            ประวัติรับเข้า-จ่ายออก
            {range && history && ` (${formatDate(history.range.from)} - ${formatDate(history.range.to)})`}
          </Typography>
          {error ? (
            <Alert severity="error">{error}</Alert>
          ) : (
            <Box
              sx={{
                borderRadius: '12px',
                border: `1px solid ${MC_COLORS.cardBorder}`,
                overflow: 'hidden',
                bgcolor: '#ffffff',
              }}
            >
              <DataGrid
                // The report search also matches similar codes and names.
                rows={history?.rows.filter((row) => row.code === part.code) ?? []}
                columns={historyColumns}
                loading={!history}
                getRowId={(row) => row.key}
                getRowClassName={({ row }) =>
                  isTransferDocNo(row.refDoc) ? 'mc-row-interactive' : ''
                }
                onRowClick={({ row }) => openDoc(row)}
                onCellKeyDown={({ row }, event) => {
                  if (event.key === 'Enter') openDoc(row);
                }}
                autoHeight
                disableRowSelectionOnClick
                showToolbar={false}
                rowHeight={48}
                columnHeaderHeight={44}
                pageSizeOptions={[10, 25, 50]}
                initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
                sx={mcDataGridSx}
                localeText={{
                  ...mcDataGridLocaleText,
                  noRowsLabel: 'ไม่มีความเคลื่อนไหวในช่วงเวลาที่เลือก',
                }}
              />
            </Box>
          )}
        </Box>
      </DialogContent>
    </Dialog>
  );
}
