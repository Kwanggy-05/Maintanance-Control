'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { McToastMessage } from '../toast-message';
import type { BranchTransferDocView, BranchTransferItemView } from '../types';
import type { DraftQtyMap, BranchReturnAction } from '../branch-return-utils';

import { useRouter } from 'next/navigation';
import { useRef, useMemo, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Paper from '@mui/material/Paper';
import Button from '@mui/material/Button';
import { DataGrid } from '@mui/x-data-grid';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import ButtonBase from '@mui/material/ButtonBase';
import useMediaQuery from '@mui/material/useMediaQuery';
import LinearProgress from '@mui/material/LinearProgress';
import InputAdornment from '@mui/material/InputAdornment';

import { Iconify } from 'src/components/iconify';

import { McToast } from './mc-toast';
import { createStockReturn } from '../api-client';
import { toastError, toastWarning } from '../toast-message';
import { PhonePill, QtyStepper, PhoneSearch } from './phone-parts';
import {
  mcCardSx,
  MC_COLORS,
  mcDataGridSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  mcDataGridLocaleText,
} from '../theme';
import {
  cancelLines,
  docProgress,
  returnedQtyOf,
  draftQtyValue,
  hasPendingWork,
  isDraftQtyValid,
  filterReturnDocs,
  itemRemainingQty,
  buildReturnItems,
  primaryReturnAction,
  returnTypeForAction,
} from '../branch-return-utils';

// ----------------------------------------------------------------------

type ActionIcon = 'solar:restart-bold' | 'solar:inbox-bold' | 'solar:danger-triangle-bold';

const ACTION_CONFIG: Record<
  BranchReturnAction,
  {
    title: string;
    icon: ActionIcon;
    doneLabel: string;
    inputLabel: string;
    submitLabel: string;
    fillLabel: string;
    notePlaceholder: string;
    successVerb: string;
    cancelVerb: string;
    errorFallback: string;
  }
> = {
  return: {
    title: 'คืนของยืมทดสอบ',
    icon: 'solar:restart-bold',
    doneLabel: 'คืนแล้ว',
    inputLabel: 'จำนวนที่คืน',
    submitLabel: 'บันทึกการคืน',
    fillLabel: 'คืนทั้งหมด',
    notePlaceholder: 'หมายเหตุการคืน (ไม่บังคับ)',
    successVerb: 'บันทึกการคืน',
    cancelVerb: 'คืนของ',
    errorFallback: 'บันทึกการคืนไม่สำเร็จ',
  },
  receive: {
    title: 'รับสินค้าชุดหลังประกอบ',
    icon: 'solar:inbox-bold',
    doneLabel: 'รับแล้ว',
    inputLabel: 'จำนวนที่รับเข้า',
    submitLabel: 'บันทึกการรับเข้า',
    fillLabel: 'รับเข้าทั้งหมด',
    notePlaceholder: 'หมายเหตุการรับเข้า (ไม่บังคับ)',
    successVerb: 'บันทึกการรับเข้า',
    cancelVerb: 'รับสินค้า',
    errorFallback: 'บันทึกการรับเข้าไม่สำเร็จ',
  },
  cancel: {
    title: 'ยกเลิกใบเบิก',
    icon: 'solar:danger-triangle-bold',
    doneLabel: '',
    inputLabel: '',
    submitLabel: 'ยืนยันยกเลิกใบเบิก',
    fillLabel: '',
    notePlaceholder: 'หมายเหตุการยกเลิก (ไม่บังคับ)',
    successVerb: 'ยกเลิกใบเบิก',
    cancelVerb: '',
    errorFallback: 'ยกเลิกใบเบิกไม่สำเร็จ',
  },
};

const MODE_LABEL: Record<BranchTransferDocView['mode'], string> = {
  branch: 'จ่ายสาขา',
  loan: 'ยืมทดสอบ',
  assembly: 'นำไปประกอบ',
};

const ACTION_TAG_SX: Record<BranchReturnAction, object> = {
  return: {
    bgcolor: MC_COLORS.greenSoft,
    color: MC_COLORS.greenText,
    border: `1px solid ${MC_COLORS.greenBorder}`,
  },
  receive: {
    bgcolor: MC_COLORS.purpleSoft,
    color: MC_COLORS.purpleText,
    border: `1px solid ${MC_COLORS.purpleBorder}`,
  },
  cancel: {
    bgcolor: MC_COLORS.overdueBg,
    color: MC_COLORS.danger,
    border: `1px solid ${MC_COLORS.overdueBorder}`,
  },
};

const PHONE_DOC_LIMIT = 20;
const PHONE_ACTION_ICON = { return: 'mc:refresh', receive: 'mc:box', cancel: 'mc:alert' } as const;

type CancelRow = {
  id: string;
  partCode: string;
  partName: string;
  unit: string;
  qty: number;
};

function defaultBangkokDateTime() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

// ----------------------------------------------------------------------

export function BranchReturnPanel({ docs }: { docs: BranchTransferDocView[] }) {
  const router = useRouter();
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'));

  const [localDocs, setLocalDocs] = useState(docs);
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedDocNo, setSelectedDocNo] = useState<string | null>(null);
  const [cancelMode, setCancelMode] = useState(false);
  const [draftQty, setDraftQty] = useState<DraftQtyMap>({});
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<McToastMessage | null>(null);

  const comboRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalDocs(docs);
  }, [docs]);

  const pickerDocs = localDocs;
  const menuDocs = useMemo(() => filterReturnDocs(pickerDocs, menuQuery), [pickerDocs, menuQuery]);
  const selectedDoc = useMemo(
    () => pickerDocs.find((doc) => doc.docNo === selectedDocNo) ?? null,
    [pickerDocs, selectedDocNo]
  );
  const readOnly = selectedDoc ? !hasPendingWork(selectedDoc) : false;
  const action: BranchReturnAction | null = selectedDoc
    ? cancelMode
      ? 'cancel'
      : primaryReturnAction(selectedDoc)
    : null;
  const cfg = action ? ACTION_CONFIG[action] : null;

  useEffect(() => {
    if (!selectedDocNo) return;
    if (pickerDocs.some((doc) => doc.docNo === selectedDocNo)) return;
    setSelectedDocNo(null);
    setQuery('');
    setCancelMode(false);
    setDraftQty({});
    setNote('');
    setMenuOpen(false);
  }, [pickerDocs, selectedDocNo]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (event: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen || activeIndex < 0) return;
    document
      .getElementById(`branch-return-option-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, menuOpen]);

  const summary = useMemo(() => {
    if (!selectedDoc || action === 'cancel') {
      return { total: 0, activeCount: 0, invalid: false };
    }
    let total = 0;
    let activeCount = 0;
    let invalid = false;
    selectedDoc.items.forEach((item) => {
      if (itemRemainingQty(item) === 0) return;
      const qty = draftQtyValue(draftQty, item);
      total += qty;
      if (qty > 0) activeCount += 1;
      if (!isDraftQtyValid(draftQty, item)) invalid = true;
    });
    return { total, activeCount, invalid };
  }, [selectedDoc, action, draftQty]);

  const cancelRows = useMemo<CancelRow[]>(() => {
    if (!selectedDoc || action !== 'cancel') return [];
    return cancelLines(selectedDoc).map(({ item, qty }) => ({
      id: item.id,
      partCode: item.partCode,
      partName: item.partName,
      unit: item.unit,
      qty,
    }));
  }, [selectedDoc, action]);
  const cancelTotal = cancelRows.reduce((sum, row) => sum + row.qty, 0);

  const submittingLabel = 'กำลังบันทึก...';
  const canSubmit =
    !submitting &&
    Boolean(selectedDoc) &&
    Boolean(action) &&
    (action === 'cancel' ? cancelRows.length > 0 : summary.total > 0 && !summary.invalid);

  // ----------------------------------------------------------------------
  // Picker handlers
  // ----------------------------------------------------------------------

  const openMenu = (showAll: boolean) => {
    setMenuQuery(showAll ? '' : query);
    setMenuOpen(true);
    setActiveIndex(-1);
  };

  const resetSelection = () => {
    setSelectedDocNo(null);
    setCancelMode(false);
    setDraftQty({});
    setNote('');
    setActiveIndex(-1);
  };

  const selectDoc = (docNo: string) => {
    const doc = pickerDocs.find((item) => item.docNo === docNo);
    if (!doc) return;
    resetSelection();
    setSelectedDocNo(doc.docNo);
    setQuery(doc.docNo);
    setMenuOpen(false);
  };

  const clearSelection = (openMenuAfter: boolean) => {
    resetSelection();
    setQuery('');
    setMenuQuery('');
    if (openMenuAfter) {
      setMenuOpen(true);
      requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      setMenuOpen(false);
    }
  };

  const handleInputChange = (value: string) => {
    setQuery(value);
    const exact = pickerDocs.find((doc) => doc.docNo.toLowerCase() === value.trim().toLowerCase());
    if (exact) {
      resetSelection();
      setSelectedDocNo(exact.docNo);
      setQuery(exact.docNo);
      setMenuOpen(false);
      return;
    }
    resetSelection();
    setMenuQuery(value);
    setMenuOpen(true);
  };

  const handleFocus = () => {
    if (menuOpen) return;
    const isSelectedExact =
      Boolean(selectedDoc) &&
      query.trim().toLowerCase() === (selectedDoc?.docNo ?? '').toLowerCase();
    openMenu(isSelectedExact);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!menuOpen) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        openMenu(
          Boolean(selectedDoc) &&
            query.trim().toLowerCase() === (selectedDoc?.docNo ?? '').toLowerCase()
        );
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (menuDocs.length === 0) return;
      setActiveIndex((index) => Math.min(index + 1, menuDocs.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (menuDocs.length === 0) return;
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (menuDocs.length === 0) return;
      const picked = menuDocs[activeIndex >= 0 ? activeIndex : 0];
      if (picked) selectDoc(picked.docNo);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setMenuOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleToggle = () => {
    if (menuOpen) {
      setMenuOpen(false);
      setActiveIndex(-1);
    } else {
      inputRef.current?.focus();
      openMenu(true);
    }
  };

  // ----------------------------------------------------------------------
  // Quantity handlers
  // ----------------------------------------------------------------------

  const setDraft = (itemId: string, value: string) => {
    setDraftQty((prev) => ({ ...prev, [itemId]: value }));
  };

  const fillAll = () => {
    if (!selectedDoc || action === 'cancel') return;
    const next: DraftQtyMap = {};
    selectedDoc.items.forEach((item) => {
      next[item.id] = String(itemRemainingQty(item));
    });
    setDraftQty(next);
  };

  const startCancel = () => {
    if (!selectedDoc) return;
    setDraftQty({});
    setNote('');
    setCancelMode(true);
  };

  const backFromCancel = () => {
    setDraftQty({});
    setNote('');
    setCancelMode(false);
  };

  const handleSubmit = async () => {
    if (!selectedDoc || !action || !cfg || submitting) return;

    if (action !== 'cancel' && summary.invalid) {
      setToast(toastWarning('มีจำนวนที่เกินยอดคงเหลือ กรุณาตรวจสอบอีกครั้ง'));
      return;
    }
    if (action !== 'cancel' && summary.total === 0) {
      setToast(toastWarning('กรุณาระบุจำนวนอย่างน้อย 1 รายการ'));
      return;
    }
    if (action === 'cancel' && cancelRows.length === 0) {
      setToast(toastWarning('ไม่มีรายการที่ต้องคืน'));
      return;
    }

    const items = buildReturnItems(selectedDoc, action, draftQty);
    if (items.length === 0) {
      setToast(toastWarning('กรุณาระบุจำนวนอย่างน้อย 1 รายการ'));
      return;
    }
    const total = items.reduce((sum, line) => sum + line.qty, 0);
    const docNo = selectedDoc.docNo;
    const previousReturned = new Map(
      selectedDoc.items.map((item) => [item.id, returnedQtyOf(item)])
    );

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('returnType', returnTypeForAction(action));
      formData.append('refDocNo', docNo);
      formData.append('returnedAt', defaultBangkokDateTime());
      formData.append('note', note.trim());
      formData.append('items', JSON.stringify(items));

      const res = await createStockReturn(formData);
      if (!res.ok) {
        setToast(toastError(res.error || cfg.errorFallback));
        return;
      }

      setLocalDocs((prev) =>
        prev.map((doc) => {
          if (doc.docNo !== docNo) return doc;
          if (action === 'cancel') {
            return { ...doc, status: 'cancelled' as const };
          }
          return {
            ...doc,
            items: doc.items.map((item) => {
              const added = items.find((line) => line.partId === Number(item.partId))?.qty ?? 0;
              if (added === 0) return item;
              return {
                ...item,
                returnedQty: (previousReturned.get(item.id) ?? 0) + added,
              };
            }),
          };
        })
      );

      clearSelection(false);
      setToast(
        action === 'cancel'
          ? `ยกเลิกใบเบิก ${docNo} และคืนสต๊อก ${total} หน่วยเรียบร้อยแล้ว`
          : `${cfg.successVerb} ${total} หน่วยจาก ${docNo} เรียบร้อยแล้ว`
      );
      router.refresh();
    } catch (error) {
      setToast(toastError(error instanceof Error ? error.message : cfg.errorFallback));
    } finally {
      setSubmitting(false);
    }
  };

  // ----------------------------------------------------------------------
  // Table columns
  // ----------------------------------------------------------------------

  const quantityColumns: GridColDef<BranchTransferItemView>[] =
    selectedDoc && cfg
      ? [
          {
            field: 'partCode',
            headerName: 'รหัส',
            flex: 0.8,
            minWidth: 92,
            sortable: false,
            renderCell: ({ row }) => (
              <Typography sx={{ fontWeight: 800, fontSize: 12.5, color: MC_COLORS.greenText }}>
                {row.partCode}
              </Typography>
            ),
          },
          {
            field: 'partName',
            headerName: 'ชื่ออะไหล่',
            flex: 1.7,
            minWidth: 170,
            sortable: false,
            renderCell: ({ row }) => (
              <Typography sx={{ fontSize: 12.5, fontWeight: 600 }}>{row.partName}</Typography>
            ),
          },
          {
            field: 'unit',
            headerName: 'หน่วย',
            flex: 0.45,
            minWidth: 58,
            sortable: false,
          },
          {
            field: 'qty',
            headerName: 'ในเอกสาร',
            flex: 0.55,
            minWidth: 78,
            sortable: false,
            align: 'right',
            headerAlign: 'right',
          },
          {
            field: 'returnedQty',
            headerName: cfg.doneLabel,
            flex: 0.55,
            minWidth: 72,
            sortable: false,
            align: 'right',
            headerAlign: 'right',
            renderCell: ({ row }) => returnedQtyOf(row),
          },
          {
            field: 'remaining',
            headerName: 'คงเหลือ',
            flex: 0.55,
            minWidth: 76,
            sortable: false,
            align: 'right',
            headerAlign: 'right',
            renderCell: ({ row }) => {
              const remaining = itemRemainingQty(row);
              if (remaining === 0) {
                return (
                  <Box
                    component="span"
                    sx={{
                      px: 1,
                      py: 0.25,
                      borderRadius: 99,
                      bgcolor: MC_COLORS.successSoft,
                      color: MC_COLORS.success,
                      fontSize: 10.5,
                      fontWeight: 700,
                    }}
                  >
                    ครบแล้ว
                  </Box>
                );
              }
              return (
                <Typography sx={{ fontWeight: 800, fontSize: 13, color: MC_COLORS.greenDark }}>
                  {remaining}
                </Typography>
              );
            },
          },
          {
            field: 'draft',
            headerName: cfg.inputLabel,
            flex: 0.85,
            minWidth: 116,
            sortable: false,
            renderCell: ({ row }) => {
              const remaining = itemRemainingQty(row);
              if (remaining === 0) {
                return (
                  <TextField
                    size="small"
                    disabled
                    value="—"
                    sx={{
                      width: 92,
                      '& .MuiOutlinedInput-root': { borderRadius: '9px', bgcolor: MC_COLORS.pageBg },
                      '& input': { textAlign: 'center', py: 0.75, fontSize: 12.5 },
                    }}
                  />
                );
              }
              const invalid = !isDraftQtyValid(draftQty, row);
              return (
                <TextField
                  size="small"
                  type="number"
                  value={draftQty[row.id] ?? '0'}
                  onChange={(event) => setDraft(row.id, event.target.value)}
                  disabled={submitting}
                  error={invalid}
                  inputProps={{
                    min: 0,
                    max: remaining,
                    step: 1,
                    onFocus: (event: React.FocusEvent<HTMLInputElement>) =>
                      event.currentTarget.select(),
                    'aria-label': `${cfg.inputLabel} ${row.partName} สูงสุด ${remaining} ${row.unit}`,
                  }}
                  sx={{
                    width: 96,
                    '& .MuiOutlinedInput-root': {
                      borderRadius: '9px',
                      bgcolor: '#ffffff',
                      '& input': {
                        py: 0.75,
                        px: 1.25,
                        textAlign: 'right',
                        fontSize: 12.5,
                        fontWeight: 700,
                      },
                      '& fieldset': { borderColor: invalid ? '#dc2626' : MC_COLORS.inputBorder },
                    },
                  }}
                />
              );
            },
          },
        ]
      : [];

  const cancelColumns: GridColDef<CancelRow>[] = [
    {
      field: 'partCode',
      headerName: 'รหัส',
      flex: 0.8,
      minWidth: 92,
      sortable: false,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, fontSize: 12.5, color: MC_COLORS.greenText }}>
          {row.partCode}
        </Typography>
      ),
    },
    {
      field: 'partName',
      headerName: 'ชื่ออะไหล่',
      flex: 1.8,
      minWidth: 180,
      sortable: false,
      renderCell: ({ row }) => (
        <Typography sx={{ fontSize: 12.5, fontWeight: 600 }}>{row.partName}</Typography>
      ),
    },
    {
      field: 'unit',
      headerName: 'หน่วย',
      flex: 0.5,
      minWidth: 60,
      sortable: false,
    },
    {
      field: 'qty',
      headerName: 'จำนวนที่จะคืน',
      flex: 0.7,
      minWidth: 96,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, fontSize: 13, color: MC_COLORS.greenDark }}>
          {row.qty}
        </Typography>
      ),
    },
  ];

  const readOnlyColumns: GridColDef<BranchTransferItemView>[] = [
    {
      field: 'partCode',
      headerName: 'รหัส',
      flex: 0.8,
      minWidth: 92,
      sortable: false,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, fontSize: 12.5, color: MC_COLORS.greenText }}>
          {row.partCode}
        </Typography>
      ),
    },
    {
      field: 'partName',
      headerName: 'ชื่ออะไหล่',
      flex: 1.8,
      minWidth: 180,
      sortable: false,
      renderCell: ({ row }) => (
        <Typography sx={{ fontSize: 12.5, fontWeight: 600 }}>{row.partName}</Typography>
      ),
    },
    {
      field: 'unit',
      headerName: 'หน่วย',
      flex: 0.5,
      minWidth: 60,
      sortable: false,
    },
    {
      field: 'qty',
      headerName: 'ในเอกสาร',
      flex: 0.55,
      minWidth: 78,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
    },
  ];

  // ----------------------------------------------------------------------
  // Render helpers
  // ----------------------------------------------------------------------

  const renderActionTag = (value: BranchReturnAction, withIcon = false) => (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.1,
        py: 0.45,
        borderRadius: '8px',
        fontSize: 11,
        fontWeight: 700,
        whiteSpace: 'nowrap',
        ...ACTION_TAG_SX[value],
      }}
    >
      {withIcon && <Iconify icon={isPhone ? PHONE_ACTION_ICON[value] : ACTION_CONFIG[value].icon} width={15} />}
      {ACTION_CONFIG[value].title}
    </Box>
  );

  const renderResultHead = (doc: BranchTransferDocView, value: BranchReturnAction) => {
    const primary = primaryReturnAction(doc);
    const progress = docProgress(doc);
    const rightButtons = (
      <>
        {value !== 'cancel' && hasPendingWork(doc) && (
          <Button
            size="small"
            variant="outlined"
            onClick={startCancel}
            disabled={submitting}
            sx={{
              ...mcOutlinedBtnSx,
              py: 0.55,
              px: 1.35,
              fontSize: 11.5,
              color: MC_COLORS.danger,
              borderColor: MC_COLORS.overdueBorder,
              '&:hover': { bgcolor: MC_COLORS.overdueBg, borderColor: '#eab5b5' },
            }}
          >
            ยกเลิกใบเบิกนี้
          </Button>
        )}
        {value === 'cancel' && primary !== 'cancel' && (
          <Button
            size="small"
            variant="outlined"
            onClick={backFromCancel}
            disabled={submitting}
            sx={{ ...mcOutlinedBtnSx, py: 0.55, px: 1.35, fontSize: 11.5 }}
          >
            {`ย้อนกลับไป${ACTION_CONFIG[primary].cancelVerb}`}
          </Button>
        )}
        <Button
          size="small"
          variant="outlined"
          onClick={() => clearSelection(true)}
          disabled={submitting}
          sx={{ ...mcOutlinedBtnSx, py: 0.55, px: 1.35, fontSize: 11.5 }}
        >
          เปลี่ยนเอกสาร
        </Button>
      </>
    );

    return (
      <>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={1.25}
          sx={{ px: 2, py: 1.75, bgcolor: MC_COLORS.surfaceSoft, borderBottom: `1px solid ${MC_COLORS.neutralSoft}` }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
            {renderActionTag(value, true)}
            <Typography sx={{ fontSize: 16, fontWeight: 800, color: MC_COLORS.greenDark }}>
              {doc.docNo}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {rightButtons}
          </Stack>
        </Stack>
        <Stack
          direction="row"
          spacing={{ xs: 0.75, sm: 2.25 }}
          flexWrap="wrap"
          useFlexGap
          sx={{
            px: 2,
            py: 1.35,
            bgcolor: MC_COLORS.surfaceSoft,
            borderBottom: `1px solid ${MC_COLORS.neutralSoft}`,
            fontSize: { xs: 13, sm: 11.5 },
            color: MC_COLORS.textSecondary,
          }}
        >
          <span>
            ประเภทเอกสาร: <b style={{ color: MC_COLORS.textPrimary }}>{MODE_LABEL[doc.mode]}</b>
          </span>
          <span>
            {doc.mode === 'loan' ? 'ปลายทาง/ผู้ยืม' : 'ปลายทาง'}:{' '}
            <b style={{ color: MC_COLORS.textPrimary }}>{doc.destBranchName}</b>
          </span>
          <span>
            วันที่นำออก: <b style={{ color: MC_COLORS.textPrimary }}>{doc.transferAt}</b>
          </span>
          <span>
            ผู้คีย์: <b style={{ color: MC_COLORS.textPrimary }}>{doc.keyerName || '-'}</b>
          </span>
          {value !== 'cancel' && (
            <span>
              ความคืบหน้า:{' '}
              <b style={{ color: MC_COLORS.textPrimary }}>
                {ACTION_CONFIG[value].doneLabel} {progress.done}/{progress.total} หน่วย
              </b>
            </span>
          )}
        </Stack>
      </>
    );
  };

  const renderPhoneItem = (
    item: { id: string; partCode: string; partName: string },
    detail: string,
    badge: React.ReactNode,
    input?: React.ReactNode
  ) => (
    <Box key={item.id} sx={{ p: 1.5, borderBottom: `1px solid ${MC_COLORS.neutralSoft}`, '&:last-of-type': { borderBottom: 0 } }}>
      <Stack direction="row" justifyContent="space-between" spacing={1.5}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 800, overflowWrap: 'anywhere' }}>{item.partName}</Typography>
          <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
            {item.partCode} · {detail}
          </Typography>
        </Box>
        <Box sx={{ flexShrink: 0 }}>{badge}</Box>
      </Stack>
      {input}
    </Box>
  );

  const renderPhoneQuantity = (item: BranchTransferItemView, currentCfg: (typeof ACTION_CONFIG)['return']) => {
    const remaining = itemRemainingQty(item);
    const invalid = !isDraftQtyValid(draftQty, item);
    return renderPhoneItem(
      item,
      `ในเอกสาร ${item.qty} · ${currentCfg.doneLabel} ${returnedQtyOf(item)} ${item.unit}`,
      remaining === 0 ? (
        <PhonePill tone="green" icon="mc:check">ครบแล้ว</PhonePill>
      ) : (
        <PhonePill tone="yellow">เหลือ {remaining}</PhonePill>
      ),
      remaining > 0 && (
        <Box sx={{ mt: 1 }}>
          <Typography sx={{ mb: 0.5, fontSize: 13, fontWeight: 700 }}>
            {currentCfg.inputLabel} ({item.unit})
          </Typography>
          <QtyStepper
            min={0}
            max={remaining}
            label={`${currentCfg.inputLabel} ${item.partName}`}
            value={draftQty[item.id] ?? '0'}
            error={invalid}
            disabled={submitting}
            onChange={(value) => setDraft(item.id, value)}
          />
          {invalid && (
            <Typography sx={{ mt: 0.5, fontSize: 12.5, fontWeight: 700, color: MC_COLORS.danger }}>
              กรอกได้ไม่เกิน {remaining} {item.unit}
            </Typography>
          )}
        </Box>
      )
    );
  };

  const renderPhonePicker = () => {
    // Documents still waiting to come back are what people open this tab for.
    const isWaiting = (doc: BranchTransferDocView) => doc.mode !== 'branch' && hasPendingWork(doc);
    const docCards = [...menuDocs.filter(isWaiting), ...menuDocs.filter((doc) => !isWaiting(doc))];

    return (
      <>
        <PhoneSearch
          inputRef={inputRef}
          id="branch-return-doc-search"
          placeholder="ค้นหาเลขที่เอกสาร สาขา หรืออะไหล่"
          value={query}
          disabled={submitting}
          onChange={handleInputChange}
        />
        {docCards.length === 0 && (
          <Typography sx={{ py: 2, textAlign: 'center', color: MC_COLORS.textSecondary }}>
            ไม่พบเอกสารที่ค้นหา
          </Typography>
        )}
        <Stack direction="row" spacing={1} sx={{ mx: -1.5, px: 1.5, pb: 0.5, overflowX: 'auto', scrollbarWidth: 'none' }}>
          {docCards.slice(0, PHONE_DOC_LIMIT).map((doc) => {
            const active = doc.docNo === selectedDocNo;
            const value = primaryReturnAction(doc);
            return (
              <ButtonBase
                key={doc.docNo}
                aria-pressed={active}
                disabled={submitting}
                onClick={() => selectDoc(doc.docNo)}
                sx={{
                  p: 1.25,
                  gap: 0.5,
                  width: 200,
                  flexShrink: 0,
                  textAlign: 'left',
                  borderRadius: '14px',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  justifyContent: 'flex-start',
                  bgcolor: active ? MC_COLORS.yellowTint : '#ffffff',
                  border: active
                    ? `2px solid ${MC_COLORS.yellowPrimary}`
                    : `1px solid ${MC_COLORS.cardBorder}`,
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ width: 1 }}>
                  <Typography sx={{ fontSize: 14, fontWeight: 800, color: MC_COLORS.greenDark }}>
                    {doc.docNo}
                  </Typography>
                  <Iconify icon="mc:chevron-right" width={16} sx={{ color: MC_COLORS.textMuted }} />
                </Stack>
                <Typography noWrap sx={{ width: 1, fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                  {MODE_LABEL[doc.mode]} · {doc.destBranchName}
                </Typography>
                <PhonePill tone={doc.status === 'cancelled' ? 'red' : isWaiting(doc) ? 'yellow' : 'green'}>
                  {menuStatus(doc, value)}
                </PhonePill>
              </ButtonBase>
            );
          })}
        </Stack>
        <Typography sx={{ mt: 1, fontSize: 12.5, color: MC_COLORS.textSecondary }}>
          {docCards.length > PHONE_DOC_LIMIT
            ? `แสดง ${PHONE_DOC_LIMIT} จาก ${docCards.length} ใบ พิมพ์ค้นหาเพื่อหาใบอื่น`
            : `${docCards.length} ใบ · ปัดซ้ายขวาเพื่อดูเพิ่ม แล้วแตะเพื่อเลือก`}
        </Typography>
      </>
    );
  };

  const renderGuide = () => (
    <Box
      sx={{
        mt: 2.25,
        p: 2.25,
        borderRadius: '14px',
        border: `1px dashed ${MC_COLORS.greenBorder}`,
        background: `linear-gradient(180deg, ${MC_COLORS.surfaceSoft} 0%, ${MC_COLORS.surfaceSoft} 100%)`,
      }}
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.75} alignItems={{ sm: 'center' }}>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: '12px',
            bgcolor: MC_COLORS.greenSoft,
            color: MC_COLORS.greenText,
            display: 'grid',
            placeItems: 'center',
            flex: '0 0 44px',
          }}
        >
          <Iconify icon="solar:inbox-bold" width={22} />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 800, color: MC_COLORS.greenDark, mb: 0.25 }}>
            ยังไม่ได้เลือกเอกสาร
          </Typography>
          <Typography sx={{ fontSize: 12, color: MC_COLORS.textSecondary }}>
            พิมพ์เลขที่เอกสารด้านบน หรือเลือกจากรายการ
            ระบบจะตรวจประเภทเอกสารและแสดงตารางที่ต้องทำให้อัตโนมัติ
          </Typography>
        </Box>
      </Stack>
      <Stack
        direction="row"
        spacing={1}
        flexWrap="wrap"
        useFlexGap
        sx={{ mt: 1.75, pt: 1.5, borderTop: `1px solid ${MC_COLORS.neutralSoft}`, alignItems: 'center' }}
      >
        <Typography
          variant="caption"
          sx={{ color: MC_COLORS.textMuted, fontWeight: 600, mr: 0.25 }}
        >
          รองรับ 3 ประเภทงาน
        </Typography>
        {(['return', 'receive', 'cancel'] as BranchReturnAction[]).map((value) => (
          <Box key={value}>{renderActionTag(value)}</Box>
        ))}
      </Stack>
    </Box>
  );

  const renderQuantityView = (doc: BranchTransferDocView, value: BranchReturnAction) => {
    const currentCfg = ACTION_CONFIG[value];
    const progress = docProgress(doc);
    const hint = summary.invalid
      ? 'มีจำนวนเกินยอดคงเหลือ'
      : summary.total === 0
        ? 'ระบุจำนวนอย่างน้อย 1 รายการ'
        : `พร้อมบันทึก · ${summary.activeCount} รายการ`;

    return (
      <Box
        sx={{
          mt: 2.25,
          border: `1px solid ${MC_COLORS.cardBorder}`,
          borderRadius: '15px',
          overflow: 'hidden',
        }}
      >
        {renderResultHead(doc, value)}
        {isPhone && (
          <LinearProgress
            variant="determinate"
            aria-label={currentCfg.doneLabel}
            value={progress.total ? (progress.done / progress.total) * 100 : 0}
            sx={{ height: 6 }}
          />
        )}
        <Box sx={{ p: 2 }}>
          <Box
            sx={{
              border: `1px solid ${MC_COLORS.cardBorder}`,
              borderRadius: '12px',
              overflow: 'hidden',
              bgcolor: '#fff',
            }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              spacing={1}
              sx={{ px: 1.75, py: 1.25, borderBottom: `1px solid ${MC_COLORS.neutralSoft}`, bgcolor: MC_COLORS.surfaceSoft }}
            >
              <Typography sx={{ fontSize: { xs: 13, sm: 12 }, color: MC_COLORS.textSecondary }}>
                <Box component="span" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
                  รายการอะไหล่ในเอกสาร
                </Box>{' '}
                · {currentCfg.doneLabel} {progress.done}/{progress.total} หน่วย · คงเหลือ{' '}
                {progress.remaining} หน่วย
              </Typography>
              <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#1c8a57' }} />
                  <Typography sx={{ fontSize: 11, color: MC_COLORS.textMuted }}>
                    รายการที่ทำครบแล้วไม่ต้องกรอก
                  </Typography>
                </Stack>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={fillAll}
                  disabled={submitting}
                  sx={{ ...mcOutlinedBtnSx, py: 0.45, px: 1.15, fontSize: 11.5 }}
                >
                  {currentCfg.fillLabel}
                </Button>
              </Stack>
            </Stack>
{isPhone ? (
<>{doc.items.map((item) => renderPhoneQuantity(item, currentCfg))}</>
) : (
            <DataGrid
              rows={doc.items}
              columns={quantityColumns}
              getRowId={(row) => row.id}
              autoHeight
              disableRowSelectionOnClick
              showToolbar={false}
              hideFooter
              rowHeight={58}
              columnHeaderHeight={44}
              sx={mcDataGridSx}
              localeText={mcDataGridLocaleText}
            />
)}
          </Box>
        </Box>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.75}
          alignItems={{ xs: 'stretch', md: 'center' }}
          sx={{ px: 2, pb: 2, flexWrap: 'wrap' }}
        >
          <TextField
            fullWidth
            size="small"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={currentCfg.notePlaceholder}
            disabled={submitting}
            sx={{
              flex: { xs: 'none', md: '1 1 260px' },
              maxWidth: { md: 440 },
              '& .MuiOutlinedInput-root': { borderRadius: '10px' },
            }}
          />
          <Stack
            direction="row"
            spacing={1.75}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ ml: { md: 'auto' } }}
          >
            <Box sx={{ textAlign: 'right' }}>
              <Typography
                sx={{ fontSize: 12, color: MC_COLORS.textSecondary, whiteSpace: 'nowrap' }}
              >
                รวมครั้งนี้{' '}
                <Box
                  component="span"
                  sx={{ fontSize: 16, fontWeight: 800, color: MC_COLORS.greenDark, mx: 0.25 }}
                >
                  {summary.total.toLocaleString('th-TH')}
                </Box>{' '}
                หน่วย
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  color: summary.invalid
                    ? MC_COLORS.danger
                    : summary.total > 0
                      ? MC_COLORS.greenText
                      : MC_COLORS.textMuted,
                  fontWeight: summary.invalid || summary.total > 0 ? 700 : 400,
                }}
              >
                {hint}
              </Typography>
            </Box>
            <Button
              variant="contained"
              disabled={!canSubmit}
              startIcon={isPhone && <Iconify icon="mc:check" />}
              onClick={handleSubmit}
              sx={{ ...mcPrimaryBtnSx, whiteSpace: 'nowrap' }}
            >
              {submitting ? submittingLabel : currentCfg.submitLabel}
            </Button>
          </Stack>
        </Stack>
      </Box>
    );
  };

  const renderReadOnlyView = (doc: BranchTransferDocView) => {
    const value = primaryReturnAction(doc);
    const progress = docProgress(doc);
    const cancelled = doc.status === 'cancelled';
    const message = cancelled
      ? 'เอกสารนี้ถูกยกเลิกแล้ว ไม่มียอดคงเหลือให้ดำเนินการ'
      : value === 'return'
        ? 'เอกสารนี้คืนครบแล้ว ไม่มียอดคงเหลือให้บันทึก'
        : 'เอกสารนี้รับครบแล้ว ไม่มียอดคงเหลือให้บันทึก';

    return (
      <Box
        sx={{
          mt: 2.25,
          border: `1px solid ${MC_COLORS.cardBorder}`,
          borderRadius: '15px',
          overflow: 'hidden',
        }}
      >
        {renderResultHead(doc, value)}
        <Box sx={{ p: 2 }}>
          <Stack
            direction="row"
            spacing={1.25}
            alignItems="flex-start"
            sx={{
              p: 1.5,
              mb: 1.75,
              borderRadius: '11px',
              bgcolor: cancelled ? MC_COLORS.overdueBg : MC_COLORS.greenSoft,
              border: `1px solid ${cancelled ? MC_COLORS.overdueBorder : MC_COLORS.greenBorder}`,
              color: cancelled ? MC_COLORS.dangerDark : MC_COLORS.greenText,
            }}
          >
            <Iconify
              icon={
                isPhone
                  ? cancelled ? 'mc:alert' : 'mc:check'
                  : cancelled ? 'solar:danger-triangle-bold' : 'solar:check-circle-bold'
              }
              width={18}
              sx={{ mt: 0.1 }}
            />
            <Typography sx={{ fontSize: { xs: 13.5, sm: 12 }, lineHeight: 1.55 }}>{message}</Typography>
          </Stack>
          <Box
            sx={{
              border: `1px solid ${MC_COLORS.cardBorder}`,
              borderRadius: '12px',
              overflow: 'hidden',
              bgcolor: '#fff',
            }}
          >
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              spacing={1.5}
              sx={{ px: 1.75, py: 1.25, borderBottom: `1px solid ${MC_COLORS.neutralSoft}`, bgcolor: MC_COLORS.surfaceSoft }}
            >
              <Typography sx={{ fontSize: 12, fontWeight: 800, color: MC_COLORS.textPrimary }}>
                รายการอะไหล่ในเอกสาร
              </Typography>
              <Typography sx={{ fontSize: 11.5, color: MC_COLORS.textMuted }}>
                ทำแล้ว {progress.done}/{progress.total} หน่วย
              </Typography>
            </Stack>
{isPhone ? (
<>{doc.items.map((item) => renderPhoneItem(item, 'ในเอกสาร', <PhonePill tone="green">{item.qty} {item.unit}</PhonePill>))}</>
) : (
            <DataGrid
              rows={doc.items}
              columns={readOnlyColumns}
              getRowId={(row) => row.id}
              autoHeight
              disableRowSelectionOnClick
              showToolbar={false}
              hideFooter
              rowHeight={52}
              columnHeaderHeight={44}
              sx={mcDataGridSx}
              localeText={mcDataGridLocaleText}
            />
)}
          </Box>
        </Box>
      </Box>
    );
  };

  const renderCancelView = (doc: BranchTransferDocView) => (
    <Box
      sx={{
        mt: 2.25,
        border: `1px solid ${MC_COLORS.cardBorder}`,
        borderRadius: '15px',
        overflow: 'hidden',
      }}
    >
      {renderResultHead(doc, 'cancel')}
      <Box sx={{ p: 2 }}>
        <Stack
          direction="row"
          spacing={1.25}
          alignItems="flex-start"
          sx={{
            p: 1.5,
            mb: 1.75,
            borderRadius: '11px',
            bgcolor: MC_COLORS.overdueBg,
            border: `1px solid ${MC_COLORS.overdueBorder}`,
            color: MC_COLORS.dangerDark,
          }}
        >
          <Iconify
            icon={isPhone ? 'mc:alert' : 'solar:danger-triangle-bold'}
            width={18}
            sx={{ color: MC_COLORS.danger, mt: 0.1 }}
          />
          <Typography sx={{ fontSize: { xs: 13.5, sm: 12 }, lineHeight: 1.55 }}>
            ระบบจะคืนอะไหล่ทั้งหมด{' '}
            <Box component="span" sx={{ fontWeight: 800 }}>
              {cancelRows.length} รายการ · {cancelTotal} หน่วย
            </Box>{' '}
            เข้าสต๊อก และเปลี่ยนสถานะเอกสารเป็น{' '}
            <Box component="span" sx={{ fontWeight: 800 }}>
              “ยกเลิกแล้ว”
            </Box>{' '}
            ไม่สามารถย้อนกลับได้
          </Typography>
        </Stack>
        <Box
          sx={{
            border: `1px solid ${MC_COLORS.cardBorder}`,
            borderRadius: '12px',
            overflow: 'hidden',
            bgcolor: '#fff',
          }}
        >
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            spacing={1.5}
            sx={{ px: 1.75, py: 1.25, borderBottom: `1px solid ${MC_COLORS.neutralSoft}`, bgcolor: MC_COLORS.surfaceSoft }}
          >
            <Typography sx={{ fontSize: 12, fontWeight: 800, color: MC_COLORS.textPrimary }}>
              รายการที่จะคืนเข้าสต๊อก
            </Typography>
            <Typography sx={{ fontSize: 11.5, color: MC_COLORS.textMuted }}>
              ตรวจสอบจำนวนก่อนยืนยัน
            </Typography>
          </Stack>
{isPhone ? (
<>{cancelRows.map((row) => renderPhoneItem(row, 'คืนเข้าสต๊อก', <PhonePill tone="red">{row.qty} {row.unit}</PhonePill>))}</>
) : (
          <DataGrid
            rows={cancelRows}
            columns={cancelColumns}
            getRowId={(row) => row.id}
            autoHeight
            disableRowSelectionOnClick
            showToolbar={false}
            hideFooter
            rowHeight={52}
            columnHeaderHeight={44}
            sx={mcDataGridSx}
            localeText={mcDataGridLocaleText}
          />
)}
        </Box>
      </Box>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.75}
        alignItems={{ xs: 'stretch', md: 'center' }}
        sx={{ px: 2, pb: 2, flexWrap: 'wrap' }}
      >
        <TextField
          fullWidth
          size="small"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={cfg?.notePlaceholder ?? 'หมายเหตุการยกเลิก (ไม่บังคับ)'}
          disabled={submitting}
          sx={{
            flex: { xs: 'none', md: '1 1 260px' },
            maxWidth: { md: 440 },
            '& .MuiOutlinedInput-root': { borderRadius: '10px' },
          }}
        />
        <Stack
          direction="row"
          spacing={1.75}
          alignItems="center"
          flexWrap="wrap"
          useFlexGap
          sx={{ ml: { md: 'auto' } }}
        >
          <Box sx={{ textAlign: 'right' }}>
            <Typography sx={{ fontSize: 12, color: MC_COLORS.textSecondary, whiteSpace: 'nowrap' }}>
              รวมที่จะคืน{' '}
              <Box
                component="span"
                sx={{ fontSize: 16, fontWeight: 800, color: MC_COLORS.greenDark, mx: 0.25 }}
              >
                {cancelTotal.toLocaleString('th-TH')}
              </Box>{' '}
              หน่วย
            </Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
              {cancelRows.length} รายการ
            </Typography>
          </Box>
          <Button
            variant="contained"
            disabled={!canSubmit}
            onClick={handleSubmit}
            sx={{
              bgcolor: MC_COLORS.danger,
              color: '#fff',
              fontWeight: 700,
              borderRadius: '12px',
              boxShadow: 'none',
              px: 2.5,
              py: 1,
              whiteSpace: 'nowrap',
              '&:hover': { bgcolor: MC_COLORS.dangerDark, boxShadow: 'none' },
            }}
          >
            {submitting ? submittingLabel : 'ยืนยันยกเลิกใบเบิก'}
          </Button>
        </Stack>
      </Stack>
    </Box>
  );

  const menuStatus = (doc: BranchTransferDocView, value: BranchReturnAction) => {
    const progress = docProgress(doc);
    if (doc.status === 'cancelled') return 'ยกเลิกแล้ว';
    if (doc.status !== 'confirmed') return 'ยังไม่ยืนยัน';
    if (value === 'cancel') return 'ยกเลิกได้';
    if (progress.remaining === 0) return value === 'return' ? 'คืนครบแล้ว' : 'รับครบแล้ว';
    if (progress.remaining === progress.total)
      return value === 'return' ? 'ยังไม่คืน' : 'ยังไม่รับ';
    return `เหลือ ${progress.remaining} หน่วย`;
  };

  const menuSub = (doc: BranchTransferDocView, value: BranchReturnAction) => {
    const progress = docProgress(doc);
    const parts = [MODE_LABEL[doc.mode], doc.destBranchName, doc.transferAt];
    if (doc.status === 'cancelled') parts.push('ยกเลิกแล้ว');
    else if (doc.status !== 'confirmed') parts.push('ฉบับร่าง');
    else if (value === 'cancel') parts.push(`${doc.items.length} รายการ`);
    else if (progress.remaining === 0) parts.push('ครบแล้ว');
    else if (progress.remaining === progress.total) parts.push('ยังไม่เริ่ม');
    else parts.push(`เหลือ ${progress.remaining} หน่วย`);
    return parts.join(' · ');
  };

  // ----------------------------------------------------------------------
  // Render
  // ----------------------------------------------------------------------

  return (
    <Box
      sx={{
        ...mcCardSx,
        overflow: 'visible',
        mb: 2.5,
        ...(isPhone && { '& .MuiButton-root': { minHeight: 44, fontSize: 13.5 } }),
      }}
    >
{!isPhone && (
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={1.5}
        sx={{
          px: { xs: 2, sm: 2.75 },
          py: 1.9,
          borderRadius: '17px 17px 0 0',
          background: `linear-gradient(120deg, ${MC_COLORS.greenDark} 0%, ${MC_COLORS.greenPrimary} 72%, #10603a 100%)`,
          color: '#fff',
          flexWrap: 'wrap',
          rowGap: 1.25,
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: '11px',
              bgcolor: 'rgba(255,255,255,0.12)',
              color: MC_COLORS.yellowPrimary,
              display: 'grid',
              placeItems: 'center',
              flex: '0 0 40px',
            }}
          >
            <Iconify icon="solar:restart-bold" width={21} />
          </Box>
          <Box>
            <Typography
              sx={{
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: 'rgba(255,255,255,0.62)',
              }}
            >
              RETURN / RECEIVE / CANCEL
            </Typography>
            <Typography
              component="h2"
              sx={{ fontSize: 18, fontWeight: 800, color: '#fff', lineHeight: 1.3 }}
            >
              คืนของยืมทดสอบ / รับสินค้าชุดหลังประกอบ / ยกเลิกใบเบิก
            </Typography>
          </Box>
        </Stack>
        <Stack
          direction="row"
          spacing={0.875}
          alignItems="center"
          sx={{
            px: 1.5,
            py: 0.75,
            borderRadius: 99,
            bgcolor: 'rgba(255,255,255,0.11)',
            border: '1px solid rgba(255,255,255,0.17)',
          }}
        >
          <Box
            sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: MC_COLORS.yellowPrimary }}
          />
          <Typography
            sx={{ fontSize: 11.5, fontWeight: 600, color: '#f4fbf6', whiteSpace: 'nowrap' }}
          >
            ตรวจประเภทเอกสารอัตโนมัติ
          </Typography>
        </Stack>
      </Stack>
)}

      <Box sx={{ p: { xs: 2, sm: 2.75 } }}>
{isPhone ? (
 renderPhonePicker()
) : (
<>
        <Typography
          component="label"
          htmlFor="branch-return-doc-search"
          sx={{
            display: 'block',
            fontSize: 12.5,
            fontWeight: 700,
            color: MC_COLORS.textPrimary,
            mb: 0.875,
          }}
        >
          เลขที่เอกสาร{' '}
          <Box component="span" sx={{ fontWeight: 500, color: MC_COLORS.textMuted, ml: 0.75 }}>
            เลือกจากรายการ หรือพิมพ์เลขที่เอกสารเอง
          </Box>
        </Typography>

        <Box ref={comboRef} sx={{ position: 'relative' }}>
          <TextField
            id="branch-return-doc-search"
            inputRef={inputRef}
            fullWidth
            size="small"
            value={query}
            onChange={(event) => handleInputChange(event.target.value)}
            onFocus={handleFocus}
            onClick={() => {
              if (!menuOpen) {
                const isSelectedExact =
                  Boolean(selectedDoc) &&
                  query.trim().toLowerCase() === (selectedDoc?.docNo ?? '').toLowerCase();
                openMenu(isSelectedExact);
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder="พิมพ์เลขที่เอกสาร หรือเลือกจากรายการ เช่น BI-261223-0002"
            autoComplete="off"
            inputProps={{
              role: 'combobox',
              'aria-expanded': menuOpen,
              'aria-controls': 'branch-return-menu',
              'aria-autocomplete': 'list',
              spellCheck: false,
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start" sx={{ color: MC_COLORS.greenText, ml: 0.25 }}>
                  <Box component="svg" viewBox="0 0 24 24" sx={{ width: 18, height: 18 }}>
                    <circle
                      cx="11"
                      cy="11"
                      r="7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <path
                      d="m20 20-3.5-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </Box>
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  {query.length > 0 && (
                    <IconButton
                      size="small"
                      aria-label="ล้างเลขที่เอกสาร"
                      title="ล้าง"
                      disabled={submitting}
                      onClick={() => clearSelection(true)}
                      sx={{
                        mr: 0.25,
                        bgcolor: MC_COLORS.neutralSoft,
                        color: MC_COLORS.textSecondary,
                        '&:hover': { bgcolor: '#e1eae4' },
                      }}
                    >
                      <Iconify icon="mingcute:close-line" width={15} />
                    </IconButton>
                  )}
                  <IconButton
                    size="small"
                    aria-label="เปิดรายการเอกสาร"
                    title="ดูรายการเอกสาร"
                    onClick={handleToggle}
                    sx={{
                      color: MC_COLORS.textSecondary,
                      '&:hover': { bgcolor: MC_COLORS.greenSoft },
                    }}
                  >
                    <Box
                      component="svg"
                      viewBox="0 0 24 24"
                      sx={{
                        width: 18,
                        height: 18,
                        transition: 'transform 0.18s',
                        transform: menuOpen ? 'rotate(180deg)' : 'none',
                      }}
                    >
                      <path
                        d="m6 9 6 6 6-6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Box>
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '13px',
                bgcolor: '#fff',
                minHeight: 48,
                pr: 0.75,
                '& fieldset': { borderColor: MC_COLORS.cardBorder, borderWidth: '1.5px' },
                '&:hover fieldset': { borderColor: MC_COLORS.greenBorder },
                '&.Mui-focused fieldset': {
                  borderColor: MC_COLORS.greenMid,
                  borderWidth: '1.5px',
                  boxShadow: '0 0 0 4px rgba(19, 107, 63, 0.1)',
                },
              },
              '& .MuiInputBase-input': { fontSize: 14, fontWeight: 600, py: 1.5, pl: 0.5 },
              '& .MuiInputBase-input::placeholder': {
                color: MC_COLORS.textMuted,
                fontWeight: 500,
                opacity: 1,
              },
            }}
          />

          {menuOpen && (
            <Paper
              id="branch-return-menu"
              role="listbox"
              aria-label="รายการเอกสาร"
              elevation={0}
              sx={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 'calc(100% + 7px)',
                zIndex: 1300,
                maxHeight: 342,
                overflowY: 'auto',
                p: 0.75,
                borderRadius: '14px',
                border: `1px solid ${MC_COLORS.cardBorder}`,
                boxShadow: '0 18px 44px rgba(6, 61, 34, 0.17)',
              }}
            >
              {menuDocs.length === 0 ? (
                <Box sx={{ py: 2.75, px: 2, textAlign: 'center' }}>
                  <Typography
                    sx={{ fontSize: 13, fontWeight: 800, color: MC_COLORS.textPrimary, mb: 0.25 }}
                  >
                    ไม่พบเอกสารที่ค้นหา
                  </Typography>
                  <Typography sx={{ fontSize: 11.5, color: MC_COLORS.textMuted }}>
                    ลองพิมพ์เลขที่เอกสาร หรือค้นหาด้วยชื่อสาขา / ประเภทงาน
                  </Typography>
                </Box>
              ) : (
                menuDocs.map((doc, index) => {
                  const value = primaryReturnAction(doc);
                  const isSelected = doc.docNo === selectedDocNo;
                  const isActive = index === activeIndex;
                  return (
                    <Box
                      key={doc.docNo}
                      id={`branch-return-option-${index}`}
                      component="button"
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseDown={(event: React.MouseEvent) => event.preventDefault()}
                      onClick={() => selectDoc(doc.docNo)}
                      sx={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1.75,
                        px: 1.5,
                        py: 1.25,
                        border: 0,
                        borderRadius: '10px',
                        bgcolor: isActive ? MC_COLORS.surfaceTint : isSelected ? MC_COLORS.greenSoft : 'transparent',
                        boxShadow: isSelected ? `inset 3px 0 0 ${MC_COLORS.greenMid}` : 'none',
                        textAlign: 'left',
                        color: MC_COLORS.textPrimary,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        '&:hover': { bgcolor: MC_COLORS.surfaceTint },
                      }}
                    >
                      <Box
                        sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.25 }}
                      >
                        <Typography
                          sx={{
                            fontSize: 13,
                            fontWeight: 800,
                            color: MC_COLORS.greenText,
                            letterSpacing: '0.01em',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {doc.docNo}
                        </Typography>
                        <Typography noWrap sx={{ fontSize: 11.5, color: MC_COLORS.textSecondary }}>
                          {menuSub(doc, value)}
                        </Typography>
                      </Box>
                      <Stack spacing={0.4} alignItems="flex-end" sx={{ flex: '0 0 auto' }}>
                        {renderActionTag(value)}
                        <Typography
                          sx={{ fontSize: 10.5, color: MC_COLORS.textMuted, whiteSpace: 'nowrap' }}
                        >
                          {menuStatus(doc, value)}
                        </Typography>
                      </Stack>
                    </Box>
                  );
                })
              )}
            </Paper>
          )}
        </Box>

        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1.5}
          flexWrap="wrap"
          useFlexGap
          sx={{ mt: 1, fontSize: 11.5, color: MC_COLORS.textMuted }}
        >
          <span>พิมพ์เลขที่เอกสารครบแล้ว ระบบจะเลือกและแสดงตารางตามประเภทให้ทันที</span>
          <span>
            เอกสารในรายการ{' '}
            <Box component="b" sx={{ color: MC_COLORS.greenText, fontWeight: 700 }}>
              {pickerDocs.length}
            </Box>{' '}
            ใบ
          </span>
        </Stack>
</>
)}

        {!selectedDoc && !isPhone && renderGuide()}
        {selectedDoc && readOnly && renderReadOnlyView(selectedDoc)}
        {selectedDoc &&
          !readOnly &&
          action &&
          cfg &&
          action !== 'cancel' &&
          renderQuantityView(selectedDoc, action)}
        {selectedDoc && !readOnly && action === 'cancel' && renderCancelView(selectedDoc)}
      </Box>

      <McToast message={toast} onClose={() => setToast(null)} />
    </Box>
  );
}
