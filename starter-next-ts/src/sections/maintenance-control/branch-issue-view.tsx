'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type {
  StockReportRow,
  StockReportData,
  BranchTransferDocView,
  BranchIssueInitialData,
} from './types';

import { useRouter } from 'next/navigation';
import { useRef, useMemo, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import { DataGrid } from '@mui/x-data-grid';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Autocomplete from '@mui/material/Autocomplete';

import { Iconify } from 'src/components/iconify';

import { McPageShell } from './components/mc-shell';
import { SignaturePad } from './components/signature-pad';
import { MAX_PHOTOS, addPhotosWithinLimit } from './photo-limit';
import { useMcCurrentUser } from './context/current-user-context';
import { BranchReturnPanel } from './components/branch-return-panel';
import { fetchStockReport, createStockTransfer } from './api-client';
import { PhotoAttachmentGrid } from './components/photo-attachment-grid';
import { StockPartDetailDialog } from './components/stock-part-detail-dialog';
import { BranchTransferDetailDialog } from './components/branch-transfer-detail-dialog';
import {
  mcCardSx,
  MC_COLORS,
  mcDarkBtnSx,
  mcDataGridSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  mcDataGridLocaleText,
} from './theme';

// ----------------------------------------------------------------------

type IssueMode = 'branch' | 'loan' | 'assembly';
type ReportTab = 'stock' | 'in' | 'out' | 'move';
type ReportPeriod = 'day' | 'monthly' | 'years' | 'custom';

const MODE_LABEL: Record<IssueMode, string> = {
  branch: 'จ่ายสาขา',
  loan: 'ยืมทดสอบ',
  assembly: 'นำไปประกอบ',
};

const EMPTY_REPORT: StockReportData = {
  summary: {
    skuCount: 0,
    totalStockQty: 0,
    receivedQty: 0,
    issuedQty: 0,
    totalStockValue: 0,
  },
  range: { from: '', to: '' },
  rows: [],
};

function defaultBangkokDateTime() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

function formatBaht(value: number) {
  return value.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

async function signatureDataUrlToFile(dataUrl: string, fileName: string) {
  const blob = await (await fetch(dataUrl)).blob();
  return new File([blob], fileName, { type: 'image/png' });
}

export function BranchIssueView({
  data,
  focusDocId,
}: {
  data: BranchIssueInitialData;
  focusDocId?: string;
}) {
  const user = useMcCurrentUser();
  const router = useRouter();

  const parts = data.parts;
  const [items, setItems] = useState<{ partId: string; qty: number }[]>([]);
  const [issueMode, setIssueMode] = useState<IssueMode>('branch');
  const [sourceBranchName, setSourceBranchName] = useState(data.branches[0]?.name ?? '');
  const [destBranchName, setDestBranchName] = useState('');
  const [sourceAddress, setSourceAddress] = useState('');
  const [transferAt, setTransferAt] = useState(defaultBangkokDateTime);
  const [barcode, setBarcode] = useState('');
  const [pickerPartId, setPickerPartId] = useState('');
  const [senderName, setSenderName] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [note, setNote] = useState('');
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [sigKeyer, setSigKeyer] = useState<string | null>(null);
  const [sigSender, setSigSender] = useState<string | null>(null);
  const [sigReceiver, setSigReceiver] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [reportTab, setReportTab] = useState<ReportTab>('stock');
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('monthly');
  const [reportDate, setReportDate] = useState(data.today);
  const [reportMonth, setReportMonth] = useState(data.month);
  const [dateFrom, setDateFrom] = useState(`${data.month}-01`);
  const [dateTo, setDateTo] = useState(data.today);
  const [reportSearch, setReportSearch] = useState('');
  const [report, setReport] = useState<StockReportData>(data.initialReport ?? EMPTY_REPORT);
  const [reportLoading, setReportLoading] = useState(false);

  const [docSearch, setDocSearch] = useState('');
  const [selectedDocNo, setSelectedDocNo] = useState<string | null>(null);
  const [selectedPartCode, setSelectedPartCode] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const evidenceInputRef = useRef<HTMLInputElement>(null);

  const partMap = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);
  const branchNames = useMemo(() => data.branches.map((b) => b.name), [data.branches]);
  const itemLines = useMemo(
    () =>
      items.map((item) => {
        const part = partMap.get(item.partId);
        const unitCost = part?.costPerUnit ?? 0;
        return {
          ...item,
          part,
          unitCost,
          amount: unitCost * item.qty,
        };
      }),
    [items, partMap]
  );
  const totalQty = itemLines.reduce((sum, line) => sum + line.qty, 0);
  const totalAmount = itemLines.reduce((sum, line) => sum + line.amount, 0);

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return data.docs;
    return data.docs.filter((doc) =>
      [
        doc.docNo,
        doc.sourceBranchName,
        doc.destBranchName,
        doc.keyerName,
        doc.senderName,
        doc.receiverName,
        ...doc.items.map((item) => `${item.partCode} ${item.partName}`),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [data.docs, docSearch]);

  useEffect(() => {
    if (!focusDocId) return;
    const doc = data.docs.find((d) => d.id === focusDocId);
    if (!doc) return;
    setDocSearch(doc.docNo);
    setSelectedDocNo(doc.docNo);
  }, [focusDocId, data.docs]);

  const reportRange = useMemo(
    () => ({
      period: reportPeriod,
      date: reportDate,
      month: reportMonth,
      from: dateFrom,
      to: dateTo,
    }),
    [reportPeriod, reportDate, reportMonth, dateFrom, dateTo]
  );

  useEffect(() => {
    let cancelled = false;
    setReportLoading(true);
    fetchStockReport({
      ...reportRange,
      tab: reportTab,
      search: reportSearch,
    })
      .then((res) => {
        if (!cancelled) setReport(res);
      })
      .catch(() => {
        if (!cancelled) setToast('โหลดรายงานสต๊อกไม่สำเร็จ');
      })
      .finally(() => {
        if (!cancelled) setReportLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reportTab, reportRange, reportSearch]);

  const selectedPart = parts.find((part) => part.code === selectedPartCode);

  const addPart = (partId: string, qty = 1) => {
    if (!partId) return;
    setItems((prev) => {
      const existing = prev.find((x) => x.partId === partId);
      if (existing) {
        return prev.map((x) => (x.partId === partId ? { ...x, qty: x.qty + qty } : x));
      }
      return [...prev, { partId, qty }];
    });
  };

  const handleBarcodeEnter = () => {
    const code = barcode.trim().toLowerCase();
    if (!code) return;
    const found = parts.find(
      (p) =>
        p.barcode.toLowerCase() === code ||
        p.code.toLowerCase() === code ||
        p.name.toLowerCase().includes(code)
    );
    if (!found) {
      setToast('ไม่พบอะไหล่ที่ค้นหา');
      return;
    }
    addPart(found.id, 1);
    setBarcode('');
  };

  const updateItemQty = (partId: string, qty: number) => {
    setItems((prev) =>
      prev
        .map((x) => (x.partId === partId ? { ...x, qty: Math.max(0, Math.floor(qty || 0)) } : x))
        .filter((x) => x.qty > 0)
    );
  };

  const removeItem = (partId: string) => {
    setItems((prev) => prev.filter((x) => x.partId !== partId));
  };

  const handleEvidencePicked = (picked: FileList | null) => {
    if (!picked || picked.length === 0) return;
    const result = addPhotosWithinLimit(evidenceFiles, picked);
    setEvidenceFiles(result.files);
    if (result.exceeded) setToast(`แนบรูปหลักฐานได้สูงสุด ${MAX_PHOTOS} รูป`);
  };

  const handleConfirm = async () => {
    if (submitting) return;
    if (!sourceBranchName) {
      setToast('กรุณาเลือกสาขาต้นทาง');
      return;
    }
    if (issueMode !== 'assembly' && !destBranchName) {
      setToast(
        issueMode === 'loan'
          ? 'กรุณาเลือกสถานที่/สาขาที่นำไปทดสอบ'
          : 'กรุณาเลือกสาขาปลายทาง'
      );
      return;
    }
    if (items.length === 0) {
      setToast('กรุณาเพิ่มรายการอะไหล่');
      return;
    }
    if (evidenceFiles.length === 0) {
      setToast('กรุณาแนบรูปหลักฐานการส่งออกอย่างน้อย 1 รูป');
      return;
    }
    if (evidenceFiles.length > MAX_PHOTOS) {
      setToast(`แนบรูปหลักฐานได้สูงสุด ${MAX_PHOTOS} รูป`);
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('mode', issueMode);
      formData.append('sourceBranchName', sourceBranchName);
      if (issueMode !== 'assembly') formData.append('destBranchName', destBranchName);
      formData.append('sourceAddress', sourceAddress);
      formData.append('transferAt', transferAt);
      formData.append('senderName', senderName);
      formData.append('receiverName', receiverName);
      formData.append('note', note);
      formData.append(
        'items',
        JSON.stringify(items.map((x) => ({ partId: Number(x.partId), qty: x.qty })))
      );
      evidenceFiles.forEach((file) => formData.append('evidence', file));
      if (sigKeyer) {
        formData.append(
          'signatureKeyer',
          await signatureDataUrlToFile(sigKeyer, 'signature-keyer.png')
        );
      }
      if (sigSender) {
        formData.append(
          'signatureSender',
          await signatureDataUrlToFile(sigSender, 'signature-sender.png')
        );
      }
      if (sigReceiver) {
        formData.append(
          'signatureReceiver',
          await signatureDataUrlToFile(sigReceiver, 'signature-receiver.png')
        );
      }

      const res = await createStockTransfer(formData);
      if (!res.ok) {
        setToast(res.error);
        return;
      }
      setItems([]);
      setEvidenceFiles([]);
      setSigKeyer(null);
      setSigSender(null);
      setSigReceiver(null);
      if (senderName) setSenderName('');
      if (receiverName) setReceiverName('');
      setNote('');
      setToast(`ยืนยันเอกสาร ${res.docNo} และตัดสต๊อกเรียบร้อยแล้ว`);
      router.refresh();
      setTimeout(() => window.location.reload(), 900);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'ยืนยันเบิกจ่ายไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    const headers =
      reportTab === 'stock'
        ? ['รหัส', 'ชื่อ', 'หน่วย', 'คงเหลือ', 'เกณฑ์ขั้นต่ำ', 'ต้นทุน/หน่วย', 'มูลค่า']
        : ['วันที่-เวลา', 'ประเภท', 'รายการ', 'รับเข้า', 'จ่ายออก', 'คงเหลือ', 'เอกสาร', 'ผู้ทำรายการ'];
    const lines = report.rows.map((row) =>
      reportTab === 'stock'
        ? [row.code, row.name, row.unit, row.stockQty, row.reorderPoint, row.costPerUnit, row.value]
        : [
            row.date,
            row.movementType,
            `${row.code} · ${row.name}`,
            row.change > 0 ? row.change : '-',
            row.change < 0 ? Math.abs(row.change) : '-',
            row.balance,
            row.refDoc,
            row.actor,
          ]
    );
    const csv = [headers, ...lines]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stock-report-${reportTab}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const issueLineColumns: GridColDef<(typeof itemLines)[number]>[] = [
    {
      field: 'partCode',
      headerName: 'รหัส',
      flex: 0.9,
      minWidth: 88,
      sortable: false,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700 }}>{row.part?.code ?? '-'}</Typography>
      ),
    },
    {
      field: 'partName',
      headerName: 'ชื่ออะไหล่',
      flex: 1.5,
      minWidth: 140,
      sortable: false,
      renderCell: ({ row }) => row.part?.name ?? '-',
    },
    {
      field: 'partUnit',
      headerName: 'หน่วย',
      flex: 0.5,
      minWidth: 58,
      sortable: false,
      renderCell: ({ row }) => row.part?.unit ?? '-',
    },
    {
      field: 'partStock',
      headerName: 'คงเหลือ',
      flex: 0.65,
      minWidth: 68,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => row.part?.stockQty ?? 0,
    },
    {
      field: 'qty',
      headerName: 'จำนวนเบิก',
      flex: 0.85,
      minWidth: 108,
      sortable: false,
      renderCell: ({ row }) => (
        <TextField
          size="small"
          type="number"
          value={row.qty}
          onChange={(e) => updateItemQty(row.partId, Number(e.target.value))}
          sx={{ width: 90, '& .MuiOutlinedInput-root': { borderRadius: '8px' } }}
        />
      ),
    },
    {
      field: 'unitCost',
      headerName: 'ต้นทุน/หน่วย',
      flex: 0.8,
      minWidth: 96,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => formatBaht(row.unitCost),
    },
    {
      field: 'amount',
      headerName: 'รวม',
      flex: 0.8,
      minWidth: 86,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700 }}>{formatBaht(row.amount)}</Typography>
      ),
    },
    {
      field: 'actions',
      headerName: '',
      flex: 0.55,
      minWidth: 68,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: ({ row }) => (
        <Button size="small" color="error" onClick={() => removeItem(row.partId)}>
          ลบ
        </Button>
      ),
    },
  ];

  const stockReportColumns: GridColDef<StockReportRow>[] = [
    {
      field: 'code',
      headerName: 'รหัสอะไหล่',
      flex: 0.85,
      minWidth: 88,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700 }}>{row.code}</Typography>
      ),
    },
    { field: 'name', headerName: 'ชื่ออะไหล่', flex: 1.6, minWidth: 150 },
    { field: 'unit', headerName: 'หน่วย', flex: 0.55, minWidth: 64 },
    {
      field: 'stockQty',
      headerName: 'คงเหลือ',
      flex: 0.7,
      minWidth: 68,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700 }}>{row.stockQty}</Typography>
      ),
    },
    {
      field: 'reorderPoint',
      headerName: 'เกณฑ์ขั้นต่ำ',
      flex: 0.7,
      minWidth: 88,
      align: 'right',
      headerAlign: 'right',
    },
    {
      field: 'costPerUnit',
      headerName: 'ต้นทุน/หน่วย',
      flex: 0.85,
      minWidth: 96,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value: number) => formatBaht(value),
    },
    {
      field: 'value',
      headerName: 'มูลค่า',
      flex: 0.85,
      minWidth: 92,
      align: 'right',
      headerAlign: 'right',
      valueFormatter: (value: number) => formatBaht(value),
    },
  ];

  const movementReportColumns: GridColDef<StockReportRow>[] = [
    { field: 'date', headerName: 'วันที่-เวลา', flex: 1, minWidth: 112 },
    { field: 'movementType', headerName: 'ประเภท', flex: 0.8, minWidth: 86 },
    {
      field: 'name',
      headerName: 'รายการ',
      flex: 1.6,
      minWidth: 154,
      renderCell: ({ row }) => (
        <Typography noWrap title={`${row.code} · ${row.name}`} sx={{ width: '100%' }}>
          <Box component="span" sx={{ fontWeight: 700, color: MC_COLORS.greenDark }}>
            {row.code}
          </Box>
          {' · '}
          {row.name}
        </Typography>
      ),
    },
    {
      field: 'inQty',
      headerName: 'รับเข้า',
      flex: 0.6,
      minWidth: 66,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700, color: '#15803d' }}>
          {row.change > 0 ? row.change : '-'}
        </Typography>
      ),
    },
    {
      field: 'outQty',
      headerName: 'จ่ายออก',
      flex: 0.6,
      minWidth: 66,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700, color: '#c2410c' }}>
          {row.change < 0 ? Math.abs(row.change) : '-'}
        </Typography>
      ),
    },
    {
      field: 'balance',
      headerName: 'คงเหลือ',
      flex: 0.65,
      minWidth: 68,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700 }}>{row.balance}</Typography>
      ),
    },
    { field: 'refDoc', headerName: 'เอกสารอ้างอิง', flex: 1, minWidth: 104 },
    { field: 'actor', headerName: 'ผู้ดำเนินการ', flex: 0.85, minWidth: 88 },
  ];

  const docColumns: GridColDef<BranchTransferDocView>[] = [
    {
      field: 'docNo',
      headerName: 'เลขที่เอกสาร',
      flex: 1,
      minWidth: 132,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
          {row.docNo}
        </Typography>
      ),
    },
    {
      field: 'mode',
      headerName: 'รูปแบบ',
      flex: 0.75,
      minWidth: 86,
      renderCell: ({ row }) => MODE_LABEL[row.mode],
    },
    {
      field: 'sourceBranchName',
      headerName: 'ต้นทาง → ปลายทาง',
      flex: 1.6,
      minWidth: 168,
      renderCell: ({ row }) => (
        <Typography noWrap title={`${row.sourceBranchName} → ${row.destBranchName}`} sx={{ width: '100%' }}>
          {row.sourceBranchName} → {row.destBranchName}
        </Typography>
      ),
    },
    { field: 'transferAt', headerName: 'วันที่นำออก', flex: 1, minWidth: 118 },
    { field: 'keyerName', headerName: 'ผู้คีย์', flex: 0.8, minWidth: 88 },
    {
      field: 'totalAmount',
      headerName: 'ยอดรวม',
      flex: 0.9,
      minWidth: 100,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700 }}>{formatBaht(row.totalAmount)} บาท</Typography>
      ),
    },
    {
      field: 'status',
      headerName: 'สถานะ',
      flex: 0.7,
      minWidth: 86,
      renderCell: ({ row }) => (
        <Typography
          sx={{
            fontWeight: 600,
            color:
              row.status === 'confirmed'
                ? '#15803d'
                : row.status === 'cancelled'
                  ? '#b91c1c'
                  : MC_COLORS.textSecondary,
          }}
        >
          {row.status === 'confirmed'
            ? 'ยืนยันแล้ว'
            : row.status === 'cancelled'
              ? 'ยกเลิกแล้ว'
              : 'ฉบับร่าง'}
        </Typography>
      ),
    },
  ];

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
            {totalQty} รายการ · {formatBaht(totalAmount)} บาท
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
                  onClick={() => setIssueMode(m.key as IssueMode)}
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
            <Autocomplete
              fullWidth
              size="small"
              options={branchNames}
              value={sourceBranchName || null}
              onChange={(_, value) => setSourceBranchName(value ?? '')}
              noOptionsText="ไม่พบสาขา"
              renderInput={(params) => (
                <TextField
                  {...params}
                  size="small"
                  placeholder="พิมพ์ค้นหา หรือเลือกสาขาต้นทาง"
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
              {issueMode === 'assembly'
                ? 'ปลายทาง'
                : issueMode === 'loan'
                  ? 'สถานที่/สาขาที่นำไปทดสอบ'
                  : 'สาขาปลายทาง'}
            </Typography>
            {issueMode === 'assembly' ? (
              <TextField
                fullWidth
                size="small"
                value="งานประกอบภายใน"
                disabled
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#f6f8f6' } }}
              />
            ) : (
              <Autocomplete
                fullWidth
                size="small"
                options={branchNames}
                value={destBranchName || null}
                onChange={(_, value) => setDestBranchName(value ?? '')}
                noOptionsText="ไม่พบสาขา"
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    placeholder="พิมพ์ค้นหา หรือเลือกสาขาปลายทาง"
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                  />
                )}
              />
            )}
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ที่อยู่สาขาต้นทาง</Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="ระบุที่อยู่ต้นทาง (ถ้ามี)"
              value={sourceAddress}
              onChange={(e) => setSourceAddress(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ยิงบาร์โค้ด หรือค้นหาชื่อ/รหัสอะไหล่</Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="สแกนบาร์โค้ด แล้วกด Enter"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleBarcodeEnter();
                }
              }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>เลือกอะไหล่จากรายการ</Typography>
            <Select
              fullWidth
              size="small"
              displayEmpty
              value={pickerPartId}
              onChange={(e) => {
                addPart(e.target.value, 1);
                setPickerPartId('');
              }}
              sx={{ borderRadius: '10px' }}
            >
              <MenuItem value="">เลือกอะไหล่</MenuItem>
              {parts.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.code} · {p.name} (คงเหลือ {p.stockQty} {p.unit})
                </MenuItem>
              ))}
            </Select>
          </Grid>
        </Grid>

        {itemLines.length === 0 ? (
          <Box sx={{ py: 3, mb: 2.5, textAlign: 'center', borderRadius: '12px', bgcolor: '#f8faf9', border: `1px dashed ${MC_COLORS.cardBorder}`, color: MC_COLORS.textMuted, fontSize: 13 }}>
            ยังไม่มีรายการ — สแกนหรือค้นหาอะไหล่ด้านบน
          </Box>
        ) : (
          <Box sx={{ mb: 2.5, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, overflow: 'hidden' }}>
            <DataGrid
              rows={itemLines}
              columns={issueLineColumns}
              getRowId={(row) => row.partId}
              autoHeight
              disableRowSelectionOnClick
              showToolbar={false}
              hideFooter
              rowHeight={56}
              columnHeaderHeight={44}
              sx={mcDataGridSx}
            />
          </Box>
        )}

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
              <TextField
                fullWidth
                size="small"
                type="datetime-local"
                value={transferAt}
                onChange={(e) => setTransferAt(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#ffffff' } }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 5.5 }}>
              <input
                ref={evidenceInputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  handleEvidencePicked(e.target.files);
                  e.target.value = '';
                }}
              />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<Iconify icon="solar:camera-add-bold" width={18} />}
                  onClick={() => evidenceInputRef.current?.click()}
                  sx={mcDarkBtnSx}
                >
                  เลือก/ถ่ายรูปหลักฐาน
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  disabled={evidenceFiles.length === 0}
                  onClick={() => setEvidenceFiles([])}
                  sx={mcOutlinedBtnSx}
                >
                  ล้างรูป
                </Button>
              </Stack>
              <Stack direction="row" justifyContent="space-between" sx={{ mt: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.greenText }}>
                  รูปที่แนบแล้ว {evidenceFiles.length} รูป
                </Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                  ต้องมี 1-{MAX_PHOTOS} รูป
                </Typography>
              </Stack>
              <PhotoAttachmentGrid
                files={evidenceFiles}
                onRemove={(index) =>
                  setEvidenceFiles((prev) => prev.filter((_, i) => i !== index))
                }
                removeAriaLabel="ลบรูปหลักฐาน"
                sx={{ mt: 1.25 }}
              />
            </Grid>
          </Grid>
        </Box>

        {/* People & Remarks */}
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่อผู้คีย์เบิก</Typography>
            <TextField fullWidth size="small" value={user?.fullName ?? '-'} InputProps={{ readOnly: true }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#f6f8f6' } }} />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่อผู้จัดส่งออก</Typography>
            <TextField fullWidth size="small" placeholder="ชื่อ-นามสกุล" value={senderName} onChange={(e) => setSenderName(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่อผู้รับสินค้าปลายทาง</Typography>
            <TextField fullWidth size="small" placeholder="ชื่อ-นามสกุล" value={receiverName} onChange={(e) => setReceiverName(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>หมายเหตุ</Typography>
            <TextField fullWidth multiline rows={2} placeholder="เลขอ้างอิง รถขนส่ง หรือรายละเอียดเพิ่มเติม" value={note} onChange={(e) => setNote(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
          </Grid>
        </Grid>

        {/* 3 Signature boxes */}
        <Grid container spacing={2} sx={{ mb: 2.5 }}>
          {[
            { label: 'ลายเซ็นผู้คีย์โอนออก (ไม่บังคับ)', value: sigKeyer, onChange: setSigKeyer },
            { label: 'ลายเซ็นผู้จัดส่งออก (ไม่บังคับ)', value: sigSender, onChange: setSigSender },
            {
              label: 'ลายเซ็นผู้รับสินค้าปลายทาง (ไม่บังคับ)',
              value: sigReceiver,
              onChange: setSigReceiver,
            },
          ].map((sig) => (
            <Grid key={sig.label} size={{ xs: 12, md: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                {sig.label}
              </Typography>
              <SignaturePad
                value={sig.value}
                onChange={sig.onChange}
                height={110}
                placeholder="ลงลายมือชื่อในกรอบนี้"
              />
            </Grid>
          ))}
        </Grid>

        <Stack direction="row" justifyContent="flex-end">
          <Button variant="contained" disabled={submitting} onClick={handleConfirm} sx={mcPrimaryBtnSx}>
            {submitting ? 'กำลังบันทึก...' : 'ยืนยันเบิกจ่ายและตัดสต๊อก'}
          </Button>
        </Stack>
      </Box>

      <BranchReturnPanel docs={data.docs} />

      {/* Historical document search */}
      <Box sx={{ ...mcCardSx, p: 2.5 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, md: 7 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>ค้นหาเอกสารโอนออกย้อนหลัง</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ค้นหาจากเลขเอกสาร สาขา ชื่อผู้เกี่ยวข้อง รหัสสินค้า บาร์โค้ด หรือชื่อสินค้า
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ค้นหาเอกสาร</Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="เช่น BI-..., ชื่อสาขา หรือรหัสสินค้า"
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            />
          </Grid>
        </Grid>

        {filteredDocs.length === 0 ? (
          <Box sx={{ py: 3, mt: 2, textAlign: 'center', color: MC_COLORS.textMuted, bgcolor: '#f8faf9', borderRadius: '12px' }}>
            ยังไม่มีประวัติการเบิกอะไหล่
          </Box>
        ) : (
          <Box sx={{ mt: 2, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, overflow: 'hidden', '& .MuiDataGrid-row': { cursor: 'pointer' } }}>
            <DataGrid
              rows={filteredDocs}
              columns={docColumns}
              getRowId={(row) => row.id}
              autoHeight
              disableRowSelectionOnClick
              onRowClick={(params) => setSelectedDocNo(params.row.docNo)}
              showToolbar={false}
              rowHeight={52}
              columnHeaderHeight={44}
              pageSizeOptions={[10, 25, 50]}
              initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
              sx={mcDataGridSx}
              localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ยังไม่มีประวัติการเบิกอะไหล่' }}
            />
          </Box>
        )}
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
            <Button size="small" variant="outlined" onClick={handleExportCsv} sx={mcOutlinedBtnSx}>ส่งออก CSV</Button>
            <Button size="small" variant="contained" onClick={() => window.print()} sx={mcPrimaryBtnSx}>พิมพ์ / PDF</Button>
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
                onClick={() => setReportTab(tab.key as ReportTab)}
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
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
            <Select
              size="small"
              value={reportPeriod}
              onChange={(e) => setReportPeriod(e.target.value as ReportPeriod)}
              sx={{ minWidth: 150, borderRadius: '10px' }}
            >
              <MenuItem value="day">รายวัน</MenuItem>
              <MenuItem value="monthly">รายเดือน</MenuItem>
              <MenuItem value="years">รายปี</MenuItem>
              <MenuItem value="custom">กำหนดช่วงวันที่</MenuItem>
            </Select>

            {reportPeriod === 'day' && (
              <TextField
                size="small"
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            )}
            {(reportPeriod === 'monthly' || reportPeriod === 'years') && (
              <TextField
                size="small"
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            )}
            {reportPeriod === 'custom' && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ sm: 'center' }}>
                <TextField
                  size="small"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
                <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.textSecondary }}>
                  ถึง
                </Typography>
                <TextField
                  size="small"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Stack>
            )}
            <TextField
              size="small"
              placeholder="ค้นหารหัส บาร์โค้ด หรือชื่อสินค้า"
              value={reportSearch}
              onChange={(e) => setReportSearch(e.target.value)}
              sx={{ flexGrow: 1, minWidth: 200, '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            />
            {reportLoading && (
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                กำลังโหลด...
              </Typography>
            )}
          </Stack>

          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            {[
              { label: 'สินค้าในคลัง', value: report.summary.skuCount.toLocaleString(), unit: 'SKU' },
              { label: 'จำนวนคงเหลือรวม', value: report.summary.totalStockQty.toLocaleString(), unit: 'หน่วย' },
              { label: 'รับเข้าในช่วง', value: report.summary.receivedQty.toLocaleString(), unit: 'หน่วย' },
              { label: 'จ่ายออกในช่วง', value: report.summary.issuedQty.toLocaleString(), unit: 'หน่วย' },
              { label: 'มูลค่าสต๊อกปัจจุบัน', value: formatBaht(report.summary.totalStockValue), unit: 'บาท' },
            ].map((k) => (
              <Grid key={k.label} size={{ xs: 6, md: 2.4 }}>
                <Box sx={{ p: 1.75, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#fcfdfc', height: '100%' }}>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{k.label}</Typography>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{k.value}</Typography>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{k.unit}</Typography>
                </Box>
              </Grid>
            ))}
          </Grid>

          <Box sx={{ borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, overflow: 'hidden' }}>
            <DataGrid
              rows={report.rows}
              columns={reportTab === 'stock' ? stockReportColumns : movementReportColumns}
              getRowId={(row) => row.key}
              getRowClassName={() => 'mc-row-interactive'}
              onRowClick={({ row }) => setSelectedPartCode(row.code)}
              onCellKeyDown={({ row }, event) => {
                if (event.key === 'Enter') setSelectedPartCode(row.code);
              }}
              autoHeight
              disableRowSelectionOnClick
              showToolbar={false}
              rowHeight={52}
              columnHeaderHeight={44}
              pageSizeOptions={[10, 25, 50]}
              initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
              sx={mcDataGridSx}
              localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ไม่พบข้อมูลในช่วงเวลาที่เลือก' }}
            />
          </Box>
        </Box>
      </Box>

      {selectedPart && (
        <StockPartDetailDialog
          part={selectedPart}
          range={reportRange}
          onClose={() => setSelectedPartCode(null)}
          onOpenDoc={setSelectedDocNo}
        />
      )}
      <BranchTransferDetailDialog docNo={selectedDocNo} onClose={() => setSelectedDocNo(null)} />

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
