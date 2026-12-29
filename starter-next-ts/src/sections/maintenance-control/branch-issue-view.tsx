'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { McToastMessage } from './toast-message';
import type { IconifyName } from 'src/components/iconify';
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
import TextField from '@mui/material/TextField';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import Autocomplete from '@mui/material/Autocomplete';
import useMediaQuery from '@mui/material/useMediaQuery';

import { fThaiDate } from 'src/utils/format-time';

import { Iconify } from 'src/components/iconify';
import { ThaiDatePicker } from 'src/components/thai-date-picker';

import { McToast } from './components/mc-toast';
import { PillTabs } from './components/pill-tabs';
import { McPageShell } from './components/mc-shell';
import { reloadWithToast } from './toast-after-reload';
import { SignaturePad } from './components/signature-pad';
import { toastError, toastWarning } from './toast-message';
import { MAX_PHOTOS, addPhotosWithinLimit } from './photo-limit';
import { useMcCurrentUser } from './context/current-user-context';
import { BarcodeScanButton } from './components/barcode-scan-button';
import { BranchReturnPanel } from './components/branch-return-panel';
import { fetchStockReport, createStockTransfer } from './api-client';
import { PhotoAttachmentGrid } from './components/photo-attachment-grid';
import { StockPartDetailDialog } from './components/stock-part-detail-dialog';
import { BranchTransferDetailDialog } from './components/branch-transfer-detail-dialog';
import { PhoneIcon, PhonePill, PhoneEmpty, PhonePager, QtyStepper, stockLevel, PhoneSearch, PhoneSegments } from './components/phone-parts';
import {
  mcCardSx,
  mcInputSx,
  MC_COLORS,
  mcDarkBtnSx,
  mcDataGridSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  mcDataGridLocaleText,
} from './theme';

// ----------------------------------------------------------------------

type IssueMode = 'branch' | 'loan' | 'assembly';
type PageTab = 'issue' | 'return' | 'report';
type ReportTab = 'stock' | 'in' | 'out' | 'move';
type ReportPeriod = 'day' | 'monthly' | 'years' | 'custom';

const MODE_LABEL: Record<IssueMode, string> = {
  branch: 'จ่ายสาขา',
  loan: 'ยืมทดสอบ',
  assembly: 'นำไปประกอบ',
};

const MODE_TIP: Record<IssueMode, string> = {
  branch: 'ระบบจะตัดสต๊อกออกถาวร และบันทึกผู้รับสินค้าปลายทางเป็นหลักฐาน',
  loan: 'ระบบจะตัดสต๊อก และติดตามเอกสารรอคืนด้วยเลขที่ใบเบิกนี้',
  assembly: 'ระบบจะตัดสต๊อกส่วนประกอบทันที และติดตามการรับสินค้าชุดใหม่กลับเข้าคลัง',
};

const MODE_TONE = { branch: 'green', loan: 'blue', assembly: 'purple' } as const;
const MODE_ICON = { branch: 'mc:send', loan: 'mc:refresh', assembly: 'mc:box' } as const;

const ISSUE_STEPS = ['ประเภท', 'รายการ', 'หลักฐาน', 'ยืนยัน'];
const DOCS_PER_PAGE = 5;
const REPORT_ROWS_PER_PAGE = 10;

const DOC_STATUS_META: Record<
  BranchTransferDocView['status'],
  { label: string; color: string; tone: 'green' | 'red' | 'neutral' }
> = {
  confirmed: { label: 'ยืนยันแล้ว', color: MC_COLORS.success, tone: 'green' },
  cancelled: { label: 'ยกเลิกแล้ว', color: MC_COLORS.danger, tone: 'red' },
  draft: { label: 'ฉบับร่าง', color: MC_COLORS.textSecondary, tone: 'neutral' },
};

const PAGE_TABS: { key: PageTab; label: string; icon: IconifyName }[] = [
  { key: 'issue', label: 'เบิกจ่าย', icon: 'mc:send' },
  { key: 'return', label: 'คืน · รับกลับ', icon: 'mc:refresh' },
  { key: 'report', label: 'รายงาน', icon: 'mc:file' },
];

const REPORT_TABS: { key: ReportTab; label: string; icon: IconifyName }[] = [
  { key: 'stock', label: 'สต๊อกคงเหลือ', icon: 'mc:box' },
  { key: 'in', label: 'รับเข้า', icon: 'mc:download' },
  { key: 'out', label: 'จ่ายออก', icon: 'mc:upload' },
  { key: 'move', label: 'ความเคลื่อนไหว', icon: 'mc:refresh' },
];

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
  const [toast, setToast] = useState<McToastMessage | null>(null);

  const evidenceInputRef = useRef<HTMLInputElement>(null);

  // The page is split into tabs; on a phone the issue form is also split into steps.
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [pageTab, setPageTab] = useState<PageTab>('issue');
  const [step, setStep] = useState(1);
  const [docPage, setDocPage] = useState(0);
  const [reportPage, setReportPage] = useState(0);
  const [evidenceUrls, setEvidenceUrls] = useState<string[]>([]);
  const showStep = (value: number) => !isPhone || step === value;
  // Hidden, not unmounted, so half-filled forms and signatures survive a tab change.
  // The document and report tables do mount with their tab: a DataGrid first drawn while hidden has no width.
  const tabSx = (tab: PageTab) => (pageTab !== tab ? { display: 'none' } : {});

  useEffect(() => {
    const urls = evidenceFiles.map((file) => URL.createObjectURL(file));
    setEvidenceUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [evidenceFiles]);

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
    setPageTab('return');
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
    setReportPage(0);
    fetchStockReport({
      ...reportRange,
      tab: reportTab,
      search: reportSearch,
    })
      .then((res) => {
        if (!cancelled) setReport(res);
      })
      .catch(() => {
        if (!cancelled) setToast(toastError('โหลดรายงานสต๊อกไม่สำเร็จ'));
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
      setToast(toastWarning('ไม่พบอะไหล่ที่ค้นหา'));
      return;
    }
    addPart(found.id, 1);
    setBarcode('');
  };

  // Exact match only: a scanned code must never pick a part by part of its name.
  const handleScan = (scanned: string) => {
    const code = scanned.toLowerCase();
    const found = parts.find((p) => p.barcode.toLowerCase() === code || p.code.toLowerCase() === code);
    if (!found) {
      setToast(toastWarning(`ไม่พบอะไหล่ที่มีบาร์โค้ด ${scanned}`));
      return;
    }
    addPart(found.id, 1);
    setToast(`เพิ่ม ${found.name} แล้ว`);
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
    if (result.exceeded) setToast(toastWarning(`แนบรูปหลักฐานได้สูงสุด ${MAX_PHOTOS} รูป`));
  };

  const stepError = (value: number) => {
    if (value === 1) {
      if (!sourceBranchName) return 'กรุณาเลือกสาขาต้นทาง';
      if (issueMode !== 'assembly' && !destBranchName)
        return issueMode === 'loan'
          ? 'กรุณาเลือกสถานที่/สาขาที่นำไปทดสอบ'
          : 'กรุณาเลือกสาขาปลายทาง';
      if (issueMode !== 'assembly' && sourceBranchName === destBranchName)
        return 'สาขาต้นทางและปลายทางต้องไม่ซ้ำกัน';
    }
    if (value === 2) {
      if (items.length === 0) return 'กรุณาเพิ่มรายการอะไหล่';
      const over = itemLines.find((line) => line.part && line.qty > line.part.stockQty);
      if (over?.part) return `${over.part.name} มีไม่พอ (คงเหลือ ${over.part.stockQty} ${over.part.unit})`;
    }
    if (value === 3) {
      if (evidenceFiles.length === 0) return 'กรุณาแนบรูปหลักฐานการส่งออกอย่างน้อย 1 รูป';
      if (evidenceFiles.length > MAX_PHOTOS) return `แนบรูปหลักฐานได้สูงสุด ${MAX_PHOTOS} รูป`;
    }
    return null;
  };

  const goToStep = (target: number) => {
    const blocked = [1, 2, 3].find((value) => value < target && stepError(value));
    const blockedReason = blocked && stepError(blocked);
    if (blockedReason) setToast(toastWarning(blockedReason));
    setStep(blocked ?? target);
    window.scrollTo({ top: 0 });
  };

  const handleConfirm = async () => {
    if (submitting) return;
    const error = stepError(1) ?? stepError(2) ?? stepError(3);
    if (error) {
      setToast(toastWarning(error));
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
        setToast(toastError(res.error));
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
      const doneMessage = `ยืนยันเอกสาร ${res.docNo} และตัดสต๊อกเรียบร้อยแล้ว`;
      setToast(doneMessage);
      router.refresh();
      setTimeout(() => reloadWithToast(doneMessage), 900);
    } catch (err) {
      setToast(toastError(err instanceof Error ? err.message : 'ยืนยันเบิกจ่ายไม่สำเร็จ'));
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
        <Typography sx={{ fontWeight: 700, color: MC_COLORS.success }}>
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
        <Typography sx={{ fontWeight: 700, color: MC_COLORS.orange }}>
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
        <Typography sx={{ fontWeight: 600, color: DOC_STATUS_META[row.status].color }}>
          {DOC_STATUS_META[row.status].label}
        </Typography>
      ),
    },
  ];

  const destLabel = issueMode === 'assembly' ? 'งานประกอบภายใน' : destBranchName;

  return (
    <McPageShell
      title="สต๊อกเบิกจ่ายสาขา"
      subtitle={
        isPhone
          ? 'เบิก โอน ยืม และรับกลับ พร้อมหลักฐานและรายงานสต๊อก'
          : 'ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time'
      }
    >
      {isPhone ? (
        <PhoneSegments value={pageTab} options={PAGE_TABS} onChange={setPageTab} />
      ) : (
        <PillTabs
          aria-label="เลือกงานเบิกจ่ายและคืน"
          value={pageTab}
          options={PAGE_TABS}
          onChange={setPageTab}
          sx={{ mb: 2.5 }}
        />
      )}

      {isPhone && pageTab === 'issue' && (
        <Box sx={{ mb: 1.5, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {ISSUE_STEPS.map((label, index) => {
            const value = index + 1;
            const active = value === step;
            const done = value < step;
            return (
              <ButtonBase
                key={label}
                aria-current={active ? 'step' : undefined}
                onClick={() => goToStep(value)}
                sx={{
                  py: 0.5,
                  gap: 0.5,
                  position: 'relative',
                  flexDirection: 'column',
                  borderRadius: '10px',
                  fontSize: 12.5,
                  fontWeight: active ? 800 : 600,
                  color: active ? MC_COLORS.greenDark : MC_COLORS.textSecondary,
                  ...(index > 0 && {
                    '&::before': {
                      content: '""',
                      top: 19,
                      height: 2,
                      right: 'calc(50% + 20px)',
                      width: 'calc(100% - 40px)',
                      position: 'absolute',
                      bgcolor: value <= step ? MC_COLORS.greenMid : MC_COLORS.cardBorder,
                    },
                  }),
                }}
              >
                <Box
                  component="span"
                  sx={{
                    width: 32,
                    height: 32,
                    fontSize: 14,
                    fontWeight: 800,
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: '50%',
                    color: active ? '#ffffff' : MC_COLORS.greenText,
                    bgcolor: active ? MC_COLORS.greenPrimary : MC_COLORS.greenTableHead,
                    ...(active && { boxShadow: '0 0 0 4px rgba(19, 107, 63, 0.12)' }),
                  }}
                >
                  {done ? <Iconify icon="mc:check" width={18} /> : value}
                </Box>
                {label}
              </ButtonBase>
            );
          })}
        </Box>
      )}

      {/* Main Form Card matching 22.png */}
      <Box sx={{ ...mcCardSx, p: { xs: 1.75, sm: 3 }, mb: 2.5, ...tabSx('issue') }}>
{!isPhone && (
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
)}

        {/* 3 Mode selector cards */}
{isPhone && step > 1 && (
          <Box sx={{ mb: 2, p: 1.5, borderRadius: '14px', bgcolor: MC_COLORS.pageBg, border: `1px solid ${MC_COLORS.cardBorder}` }}>
            <PhonePill tone={MODE_TONE[issueMode]}>{MODE_LABEL[issueMode]}</PhonePill>
            <Typography sx={{ mt: 0.75, fontSize: 14, color: MC_COLORS.textSecondary }}>
              {sourceBranchName}{' '}
              <Iconify icon="mc:arrow-right" width={16} sx={{ verticalAlign: '-3px', color: MC_COLORS.textMuted }} />{' '}
              <Box component="b" sx={{ color: MC_COLORS.greenDark }}>{destLabel}</Box>
            </Typography>
          </Box>
        )}

        {showStep(1) && (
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
                    bgcolor: active ? MC_COLORS.surfaceTint : '#ffffff',
                    border: active ? `1.5px solid ${MC_COLORS.yellowPrimary}` : `1px solid ${MC_COLORS.cardBorder}`,
                    ...(isPhone && {
                      gap: 1.25,
                      display: 'flex',
                      ...(active && { bgcolor: MC_COLORS.yellowTint, boxShadow: '0 0 0 3px rgba(247, 190, 22, 0.12)' }),
                    }),
                  }}
                >
                  {isPhone && (
                    <Box
                      component="span"
                      sx={{
                        width: 22,
                        height: 22,
                        flexShrink: 0,
                        display: 'grid',
                        color: MC_COLORS.onYellow,
                        borderRadius: '50%',
                        placeItems: 'center',
                        bgcolor: active ? MC_COLORS.yellowPrimary : '#ffffff',
                        border: `1.5px solid ${active ? MC_COLORS.yellowPrimary : MC_COLORS.inputBorder}`,
                      }}
                    >
                      {active && <Iconify icon="mc:check" width={14} />}
                    </Box>
                  )}
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{m.title}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{m.sub}</Typography>
                  </Box>
                </Box>
              </Grid>
            );
          })}
        </Grid>
)}

        <Grid container spacing={2} sx={{ mb: 2 }}>
{showStep(1) && (
<>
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
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: MC_COLORS.pageBg } }}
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
          {isPhone && (
            <Grid size={{ xs: 12 }}>
              <Stack
                direction="row"
                spacing={1}
                sx={{
                  p: 1.25,
                  fontSize: 13,
                  borderRadius: '12px',
                  color: MC_COLORS.greenText,
                  bgcolor: MC_COLORS.greenSoft,
                  border: `1px solid ${MC_COLORS.greenBorder}`,
                }}
              >
                <Iconify icon={MODE_ICON[issueMode]} width={18} sx={{ mt: 0.25, flexShrink: 0 }} />
                <span>{MODE_TIP[issueMode]}</span>
              </Stack>
            </Grid>
          )}
</>
)}

{showStep(2) && (
<>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ยิงบาร์โค้ด หรือค้นหาชื่อ/รหัสอะไหล่</Typography>
            <Stack direction="row" spacing={1}>
            <TextField
              fullWidth
              size="small"
              placeholder={isPhone ? 'บาร์โค้ด รหัส หรือชื่ออะไหล่' : 'สแกนบาร์โค้ด แล้วกด Enter'}
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleBarcodeEnter();
                }
              }}
              slotProps={{
                input: {
                  endAdornment: isPhone && (
                    <Button onClick={handleBarcodeEnter} sx={{ mr: -1, minHeight: 40, fontWeight: 700, color: MC_COLORS.greenText }}>
                      เพิ่ม
                    </Button>
                  ),
                },
              }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            />
            {isPhone && <BarcodeScanButton onScan={handleScan} />}
            </Stack>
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
</>
)}
        </Grid>

        {!showStep(2) ? null : itemLines.length === 0 && isPhone ? (
          <PhoneEmpty icon="mc:scan">ยังไม่มีรายการ สแกนหรือค้นหาอะไหล่ด้านบน</PhoneEmpty>
        ) : itemLines.length === 0 ? (
          <Box sx={{ py: 3, mb: 2.5, textAlign: 'center', borderRadius: '12px', bgcolor: MC_COLORS.surfaceSoft, border: `1px dashed ${MC_COLORS.cardBorder}`, color: MC_COLORS.textMuted, fontSize: 13 }}>
            ยังไม่มีรายการ — สแกนหรือค้นหาอะไหล่ด้านบน
          </Box>
        ) : isPhone ? (
          <Stack spacing={1.25}>
            {itemLines.map(({ partId, part, qty, unitCost, amount }) => {
              const overStock = qty > (part?.stockQty ?? 0);
              return (
                <Box key={partId} sx={{ p: 1.5, borderRadius: '14px', border: `1px solid ${overStock ? MC_COLORS.overdueBorder : MC_COLORS.cardBorder}` }}>
                  <Stack direction="row" justifyContent="space-between" spacing={1}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: 15, fontWeight: 800, overflowWrap: 'anywhere' }}>{part?.name ?? '-'}</Typography>
                      <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                        {part?.code} · คงเหลือ {part?.stockQty ?? 0} {part?.unit} · ฿{formatBaht(unitCost)}/{part?.unit}
                      </Typography>
                    </Box>
                    <IconButton
                      aria-label={`ลบ ${part?.name ?? 'รายการ'}`}
                      onClick={() => removeItem(partId)}
                      sx={{ width: 44, height: 44, mt: -0.5, mr: -0.5, color: MC_COLORS.textMuted }}
                    >
                      <Iconify icon="mc:trash" />
                    </IconButton>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1 }}>
                    <QtyStepper
                      value={qty}
                      label="จำนวนเบิก"
                      error={overStock}
                      onChange={(value) => Number(value) >= 1 && updateItemQty(partId, Number(value))}
                    />
                    <Typography sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>฿{formatBaht(amount)}</Typography>
                  </Stack>
                  {overStock && (
                    <Typography sx={{ mt: 0.75, fontSize: 12.5, fontWeight: 700, color: MC_COLORS.danger }}>
                      จำนวนเบิกเกินคงเหลือในคลัง
                    </Typography>
                  )}
                </Box>
              );
            })}
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{
                p: 1.5,
                borderRadius: '15px',
                color: MC_COLORS.greenDark,
                bgcolor: MC_COLORS.greenSoft,
                border: `1px solid ${MC_COLORS.greenBorder}`,
              }}
            >
              <Typography sx={{ fontSize: 14, fontWeight: 700 }}>
                รวม {items.length} รายการ · {totalQty} หน่วย
              </Typography>
              <Typography sx={{ fontSize: 18, fontWeight: 800 }}>฿{formatBaht(totalAmount)}</Typography>
            </Stack>
          </Stack>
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
{showStep(3) && (
        <Box sx={{ p: 2, mb: 2.5, borderRadius: '14px', bgcolor: MC_COLORS.surfaceSoft, border: `1px solid ${MC_COLORS.greenBorder}` }}>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, md: 3.5 }}>
              {isPhone && <PhoneIcon icon="mc:camera" />}
              <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText }}>หลักฐานการส่งออก</Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>วันที่นำสินค้าออกและรูปตรวจนับ</Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                ถ่ายให้เห็นรายการและจำนวนสินค้าในภาพ ระบบจะประทับวัน-เวลาและเลขขนาดไฟล์อัตโนมัติ
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>วันที่และเวลานำสินค้าออก</Typography>
              <ThaiDatePicker
                mode="datetime"
                fullWidth
                size="small"
                value={transferAt}
                onChange={setTransferAt}
                sx={mcInputSx}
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
                  startIcon={<Iconify icon={isPhone ? 'mc:camera' : 'solar:camera-add-bold'} width={18} />}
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
              {isPhone && evidenceUrls.length > 0 && (
                <Box sx={{ mt: 1.25, gap: 1, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>
                  {evidenceUrls.map((url, index) => (
                    <Box
                      key={url}
                      component="img"
                      src={url}
                      alt={`รูปหลักฐาน ${index + 1}`}
                      sx={{ width: 1, aspectRatio: '1', objectFit: 'cover', borderRadius: '10px' }}
                    />
                  ))}
                </Box>
              )}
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
)}

        {/* People & Remarks */}
{showStep(3) && (
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่อผู้คีย์เบิก</Typography>
            <TextField fullWidth size="small" value={user?.fullName ?? '-'} InputProps={{ readOnly: true }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: MC_COLORS.pageBg } }} />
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
)}

        {isPhone && step === 4 && (
          <Box sx={{ mb: 2.5 }}>
            <Typography variant="subtitle1" sx={{ mb: 1, fontWeight: 800 }}>ตรวจสอบก่อนยืนยัน</Typography>
            {[
              ...itemLines.map((line) => ({
                key: line.partId,
                label: `${line.part?.name ?? '-'} ×${line.qty}`,
                value: `฿${formatBaht(line.amount)}`,
              })),
              { key: 'total', label: `มูลค่ารวม (${totalQty} หน่วย)`, value: `฿${formatBaht(totalAmount)}` },
              { key: 'time', label: 'วันที่นำสินค้าออก', value: fThaiDate(transferAt) },
              { key: 'photos', label: 'หลักฐานรูปภาพ', value: `${evidenceFiles.length} รูป` },
              { key: 'sender', label: 'ผู้จัดส่ง', value: senderName || '-' },
              { key: 'receiver', label: 'ผู้รับปลายทาง', value: receiverName || '-' },
            ].map((row) => (
              <Stack
                key={row.key}
                direction="row"
                spacing={1.5}
                justifyContent="space-between"
                sx={{ py: 1, fontSize: 14, borderBottom: `1px solid ${MC_COLORS.cardBorder}` }}
              >
                <Box sx={{ minWidth: 0, color: MC_COLORS.textSecondary, overflowWrap: 'anywhere' }}>{row.label}</Box>
                <Box sx={{ flexShrink: 0, maxWidth: '60%', fontWeight: 800, textAlign: 'right', overflowWrap: 'anywhere' }}>
                  {row.value}
                </Box>
              </Stack>
            ))}
          </Box>
        )}

        {/* 3 Signature boxes (kept mounted: the canvas loses its drawing when removed) */}
        <Grid container spacing={2} sx={{ mb: 2.5, ...(!showStep(4) && { display: 'none' }) }}>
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

{!isPhone && (
        <Stack direction="row" justifyContent="flex-end">
          <Button variant="contained" disabled={submitting} onClick={handleConfirm} sx={mcPrimaryBtnSx}>
            {submitting ? 'กำลังบันทึก...' : 'ยืนยันเบิกจ่ายและตัดสต๊อก'}
          </Button>
        </Stack>
)}

      </Box>

      {isPhone && pageTab === 'issue' && (
        <Stack
          direction="row"
          spacing={1}
          sx={{
            mx: -1.5,
            mb: -2,
            p: 1.5,
            bottom: 0,
            zIndex: 9,
            position: 'sticky',
            bgcolor: '#ffffff',
            pb: 'calc(12px + env(safe-area-inset-bottom))',
            borderTop: `1px solid ${MC_COLORS.cardBorder}`,
          }}
        >
          {step > 1 && (
            <Button disabled={submitting} onClick={() => goToStep(step - 1)} sx={{ ...mcOutlinedBtnSx, minHeight: 46, flex: 1 }}>
              ย้อนกลับ
            </Button>
          )}
          <Button
            variant="contained"
            disabled={submitting}
            startIcon={step === 4 && <Iconify icon="mc:check" />}
            endIcon={step < 4 && <Iconify icon="mc:arrow-right" />}
            onClick={() => (step < 4 ? goToStep(step + 1) : handleConfirm())}
            sx={{ ...mcPrimaryBtnSx, minHeight: 46, flex: 2, px: 1 }}
          >
            {step < 4
              ? `ถัดไป: ${ISSUE_STEPS[step]}`
              : submitting
                ? 'กำลังบันทึก...'
                : 'ยืนยันและตัดสต๊อก'}
          </Button>
        </Stack>
      )}

      <Box sx={tabSx('return')}>
        <BranchReturnPanel docs={data.docs} />
      </Box>

      {/* Historical document search */}
      <Box sx={{ ...mcCardSx, p: { xs: 1.75, sm: 2.5 }, ...tabSx('return') }}>
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, md: 7 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>ค้นหาเอกสารโอนออกย้อนหลัง</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ค้นหาจากเลขเอกสาร สาขา ชื่อผู้เกี่ยวข้อง รหัสสินค้า บาร์โค้ด หรือชื่อสินค้า
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ค้นหาเอกสาร</Typography>
            {isPhone ? (
              <PhoneSearch
                placeholder="เลขเอกสาร สาขา หรือรหัสสินค้า"
                value={docSearch}
                onChange={(value) => {
                  setDocSearch(value);
                  setDocPage(0);
                }}
              />
            ) : (
            <TextField
              fullWidth
              size="small"
              placeholder="เช่น BI-..., ชื่อสาขา หรือรหัสสินค้า"
              value={docSearch}
              onChange={(e) => {
                setDocSearch(e.target.value);
                setDocPage(0);
              }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            />
            )}
          </Grid>
        </Grid>

        {filteredDocs.length === 0 ? (
          <Box sx={{ py: 3, mt: 2, textAlign: 'center', color: MC_COLORS.textMuted, bgcolor: MC_COLORS.surfaceSoft, borderRadius: '12px' }}>
            ยังไม่มีประวัติการเบิกอะไหล่
          </Box>
        ) : isPhone ? (
          <Box sx={{ mt: 1 }}>
            {filteredDocs.slice(docPage * DOCS_PER_PAGE, (docPage + 1) * DOCS_PER_PAGE).map((doc) => (
              <ButtonBase
                key={doc.id}
                onClick={() => setSelectedDocNo(doc.docNo)}
                sx={{
                  py: 1.5,
                  gap: 1.25,
                  width: 1,
                  textAlign: 'left',
                  borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                }}
              >
                <PhoneIcon icon={MODE_ICON[doc.mode]} tone={MODE_TONE[doc.mode]} />
                <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                  <Typography sx={{ fontSize: 14, fontWeight: 800, color: MC_COLORS.greenDark }}>{doc.docNo}</Typography>
                  <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                    {MODE_LABEL[doc.mode]} · {doc.sourceBranchName} → {doc.destBranchName}
                  </Typography>
                  <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>{doc.transferAt}</Typography>
                </Box>
                <Box sx={{ flexShrink: 0, textAlign: 'right' }}>
                  <Typography sx={{ mb: 0.5, fontSize: 14, fontWeight: 800, color: MC_COLORS.greenDark }}>
                    ฿{formatBaht(doc.totalAmount)}
                  </Typography>
                  <PhonePill tone={DOC_STATUS_META[doc.status].tone}>{DOC_STATUS_META[doc.status].label}</PhonePill>
                </Box>
              </ButtonBase>
            ))}
            <PhonePager count={filteredDocs.length} page={docPage} perPage={DOCS_PER_PAGE} onChange={setDocPage} />
          </Box>
        ) : (
          <Box sx={{ mt: 2, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, overflow: 'hidden', '& .MuiDataGrid-row': { cursor: 'pointer' } }}>
            {pageTab === 'return' && (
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
            )}
          </Box>
        )}
      </Box>

      {/* Inventory Report Card matching 22.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden', mb: 2.5, ...tabSx('report') }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={{ xs: 1.5, sm: 0 }} sx={{ p: { xs: 1.75, sm: 2.5 } }}>
          <Box>
            <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText }}>INVENTORY REPORT</Typography>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>รายงานสต๊อกสินค้า</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>ตรวจสอบยอดคงเหลือ รับเข้า จ่ายออก และความเคลื่อนไหวตามช่วงเวลา</Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ '& .MuiButton-root': { flexGrow: { xs: 1, sm: 0 }, minHeight: { xs: 44, sm: 'auto' } } }}>
            <Button size="small" variant="outlined" startIcon={isPhone && <Iconify icon="mc:download" />} onClick={handleExportCsv} sx={mcOutlinedBtnSx}>ส่งออก CSV</Button>
            <Button size="small" variant="contained" startIcon={isPhone && <Iconify icon="mc:printer" />} onClick={() => window.print()} sx={mcPrimaryBtnSx}>พิมพ์ / PDF</Button>
          </Stack>
        </Stack>

        <Box sx={{ p: { xs: 1.75, sm: 2.5 }, pt: { xs: 0, sm: 0 } }}>
          {isPhone ? (
            <>
              <PhoneSegments value={reportTab} options={REPORT_TABS} onChange={setReportTab} />
              <PhoneSegments
                value={reportPeriod}
                options={[
                  { key: 'day', label: 'รายวัน' },
                  { key: 'monthly', label: 'รายเดือน' },
                  { key: 'years', label: 'รายปี' },
                  { key: 'custom', label: 'กำหนดเอง' },
                ]}
                onChange={setReportPeriod}
              />
            </>
          ) : (
            <PillTabs
              aria-label="เลือกรายงาน"
              value={reportTab}
              options={REPORT_TABS}
              onChange={setReportTab}
              sx={{ mb: 2.5 }}
            />
          )}
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
{!isPhone && (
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
)}

            {reportPeriod === 'day' && (
              <ThaiDatePicker
                size="small"
                value={reportDate}
                onChange={setReportDate}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            )}
            {(reportPeriod === 'monthly' || reportPeriod === 'years') && (
              <ThaiDatePicker
                mode="month"
                size="small"
                value={reportMonth}
                onChange={setReportMonth}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            )}
            {reportPeriod === 'custom' && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ sm: 'center' }}>
                <ThaiDatePicker
                  size="small"
                  value={dateFrom}
                  onChange={setDateFrom}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
                <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.textSecondary }}>
                  ถึง
                </Typography>
                <ThaiDatePicker
                  size="small"
                  value={dateTo}
                  onChange={setDateTo}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Stack>
            )}
            {isPhone ? (
              <PhoneSearch
                placeholder="ค้นหารหัส บาร์โค้ด หรือชื่อสินค้า"
                value={reportSearch}
                onChange={setReportSearch}
              />
            ) : (
              <TextField
                size="small"
                placeholder="ค้นหารหัส บาร์โค้ด หรือชื่อสินค้า"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                sx={{ flexGrow: 1, minWidth: 200, '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            )}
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
            ].map((k, index) => (
              <Grid key={k.label} size={{ xs: index === 4 ? 12 : 6, md: 2.4 }}>
                <Box sx={{ p: 1.75, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: MC_COLORS.surfaceSoft, height: '100%', ...(isPhone && index === 4 && { background: `linear-gradient(150deg, ${MC_COLORS.surfaceTint}, ${MC_COLORS.surfaceSoft})`, borderColor: MC_COLORS.greenBorder }) }}>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{k.label}</Typography>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{k.value}</Typography>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{k.unit}</Typography>
                </Box>
              </Grid>
            ))}
          </Grid>

          {isPhone ? (
            <Box>
              <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                  {REPORT_TABS.find((tab) => tab.key === reportTab)?.label}
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>{report.rows.length} รายการ</Typography>
              </Stack>
              {report.rows.length === 0 && (
                <Typography sx={{ py: 3, textAlign: 'center', color: MC_COLORS.textSecondary }}>
                  ไม่พบข้อมูลในช่วงเวลาที่เลือก
                </Typography>
              )}
              {report.rows
                .slice(reportPage * REPORT_ROWS_PER_PAGE, (reportPage + 1) * REPORT_ROWS_PER_PAGE)
                .map((row) => {
                  const level = stockLevel(row);
                  return (
                    <ButtonBase
                      key={row.key}
                      onClick={() => setSelectedPartCode(row.code)}
                      sx={{
                        py: 1.5,
                        gap: 1.25,
                        width: 1,
                        textAlign: 'left',
                        borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                      }}
                    >
                      {reportTab === 'stock' ? (
                        <PhoneIcon icon="mc:box" />
                      ) : (
                        <PhoneIcon
                          tone={row.change > 0 ? 'green' : 'orange'}
                          icon={row.change > 0 ? 'mc:download' : 'mc:upload'}
                        />
                      )}
                      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                        <Typography sx={{ fontSize: 14, fontWeight: 700, overflowWrap: 'anywhere' }}>{row.name}</Typography>
                        <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, overflowWrap: 'anywhere' }}>
                          {reportTab === 'stock'
                            ? `${row.code} · ฿${formatBaht(row.costPerUnit)}/${row.unit}`
                            : [row.movementType, row.refDoc, row.actor, row.date].filter((v) => v && v !== '-').join(' · ')}
                        </Typography>
                      </Box>
                      <Box sx={{ flexShrink: 0, textAlign: 'right' }}>
                        {reportTab === 'stock' ? (
                          <>
                            <Typography sx={{ mb: 0.5, fontSize: 15, fontWeight: 800, color: MC_COLORS.greenDark }}>
                              {row.stockQty} {row.unit}
                            </Typography>
                            <PhonePill tone={level.tone}>{level.label}</PhonePill>
                          </>
                        ) : (
                          <>
                            <Typography sx={{ fontSize: 16, fontWeight: 800, color: row.change > 0 ? MC_COLORS.success : MC_COLORS.orange }}>
                              {row.change > 0 ? `+${row.change}` : row.change}
                            </Typography>
                            <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>คงเหลือ {row.balance}</Typography>
                          </>
                        )}
                      </Box>
                    </ButtonBase>
                  );
                })}
              <PhonePager
                count={report.rows.length}
                page={reportPage}
                perPage={REPORT_ROWS_PER_PAGE}
                onChange={setReportPage}
              />
            </Box>
          ) : (
          <Box sx={{ borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, overflow: 'hidden' }}>
            {pageTab === 'report' && (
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
            )}
          </Box>
          )}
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

      <McToast message={toast} onClose={() => setToast(null)} />
    </McPageShell>
  );
}
