'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { McToastMessage } from './toast-message';
import type { RepairTicket, SparePartItem, MaterialRequestItem } from './mock-data';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import { DataGrid } from '@mui/x-data-grid';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import useMediaQuery from '@mui/material/useMediaQuery';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import Autocomplete, { createFilterOptions } from '@mui/material/Autocomplete';

import { Iconify } from 'src/components/iconify';

import { McToast } from './components/mc-toast';
import { McSectionCard } from './components/mc-ui';
import { McPageShell } from './components/mc-shell';
import { toastError, toastWarning } from './toast-message';
import { useMcCurrentUser } from './context/current-user-context';
import { canCreateMaterialRequests, canApproveMaterialRequests } from './permissions';
import { PhoneChips, PhoneEmpty, PhonePager, PhoneSheet, QtyStepper } from './components/phone-parts';
import {
  issueMaterialRequest,
  createMaterialRequest,
  rejectMaterialRequest,
  approveMaterialRequest,
} from './api-client';
import {
  mcCardSx,
  MC_COLORS,
  mcDataGridSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  TICKET_STATUS_META,
  mcDataGridLocaleText,
} from './theme';

// ----------------------------------------------------------------------

const CARDS_PER_PAGE = 10;
const filterParts = createFilterOptions<SparePartItem>({
  stringify: (part) => [part.name, part.code, part.barcode].filter(Boolean).join(' '),
});
const STATUSES: MaterialRequestItem['status'][] = [
  'รออนุมัติ',
  'อนุมัติแล้ว',
  'เบิก ERP แล้ว',
  'ปฏิเสธ',
];
const STATUS_COLORS: Record<MaterialRequestItem['status'], { color: string; bgcolor: string }> = {
  รออนุมัติ: { color: '#92400e', bgcolor: '#fef3c7' },
  อนุมัติแล้ว: { color: '#1d4ed8', bgcolor: '#dbeafe' },
  'เบิก ERP แล้ว': { color: '#15803d', bgcolor: '#dcfce7' },
  ปฏิเสธ: { color: '#b91c1c', bgcolor: '#fee2e2' },
};

type RequestAction = 'approve' | 'reject' | 'issue';

const CONFIRM_TEXT: Record<RequestAction, { title: string; warning: string; button: string }> = {
  approve: {
    title: 'อนุมัติคำขอนี้?',
    warning: 'อนุมัติแล้วเปลี่ยนกลับไม่ได้ สต๊อกจะยังไม่ถูกตัดจนกว่าจะกดเบิก',
    button: 'ยืนยันอนุมัติ',
  },
  reject: {
    title: 'ปฏิเสธคำขอนี้?',
    warning: 'ปฏิเสธแล้วเปลี่ยนกลับไม่ได้ ถ้ายังต้องใช้ ต้องสร้างคำขอใหม่',
    button: 'ยืนยันปฏิเสธ',
  },
  issue: {
    title: 'เบิกและตัดสต๊อก?',
    warning: 'ระบบจะตัดสต๊อกและเพิ่มค่าอะไหล่ในใบงานทันที เปลี่ยนกลับไม่ได้',
    button: 'ยืนยันเบิก',
  },
};

export function MaterialRequestView({
  initialRequests,
  tickets,
  parts,
  initialTicketNo,
}: {
  initialRequests: MaterialRequestItem[];
  tickets: RepairTicket[];
  parts: SparePartItem[];
  initialTicketNo?: string;
}) {
  const router = useRouter();
  const currentUser = useMcCurrentUser();
  const canApprove = canApproveMaterialRequests(currentUser);
  const canCreate = canCreateMaterialRequests(currentUser);
  const [requests, setRequests] = useState<MaterialRequestItem[]>(initialRequests);
  const mtTickets = tickets.filter((t) => t.id.startsWith('MT-'));
  const preselectedTicket = mtTickets.find((t) => t.id === initialTicketNo);
  const [jobId, setJobId] = useState(preselectedTicket?.id ?? '');
  const [partId, setPartId] = useState('');
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<McToastMessage | null>(null);
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [sheetOpen, setSheetOpen] = useState(Boolean(preselectedTicket));
  const [statusFilter, setStatusFilter] = useState<MaterialRequestItem['status'] | null>(null);
  const [cardPage, setCardPage] = useState(0);
  // Kept after closing, so the text does not vanish while the dialog fades out.
  const [confirm, setConfirm] = useState<{ action: RequestAction; row: MaterialRequestItem } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const ticketOptions = [...mtTickets].sort((a, b) => {
    const aClosed = a.status === 'closed' || a.status === 'cancelled';
    const bClosed = b.status === 'closed' || b.status === 'cancelled';
    if (aClosed !== bClosed) return aClosed ? 1 : -1;
    if (a.status === 'waiting_parts' && b.status !== 'waiting_parts') return -1;
    if (b.status === 'waiting_parts' && a.status !== 'waiting_parts') return 1;
    return 0;
  });

  const handleCreate = async () => {
    if (!canCreate) {
      setToast(toastWarning('บัญชีนี้ไม่มีสิทธิ์สร้างคำขอเบิกอะไหล่'));
      return;
    }
    if (!mtTickets.length || !parts.length) {
      setToast(toastWarning('ไม่มีข้อมูล Job MT หรืออะไหล่ในฐานข้อมูล'));
      return;
    }
    if (!jobId) {
      setToast(toastWarning('กรุณาเลือก Job'));
      return;
    }
    if (!partId) {
      setToast(toastWarning('กรุณาเลือกอะไหล่'));
      return;
    }
    const part = parts.find((p) => p.id === partId);
    const ticket = mtTickets.find((t) => t.id === jobId);
    if (!part || !ticket) {
      setToast(toastWarning('ไม่พบ Job หรืออะไหล่ที่เลือก'));
      return;
    }
    const res = await createMaterialRequest({
      ticketNo: ticket.id,
      partId: part.id,
      qty: Math.max(1, qty),
      note,
    });
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setRequests((prev) => [res.item, ...prev]);
    setNote('');
    setQty(1);
    setSheetOpen(false);
    setStatusFilter(null);
    setCardPage(0);
    setToast(`สร้างรายการขอเบิก ${res.item.id} เรียบร้อยแล้ว`);
    router.refresh();
  };

  const handleApprove = async (requestNo: string) => {
    const res = await approveMaterialRequest(requestNo);
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setRequests((prev) =>
      prev.map((item) => (item.id === requestNo ? { ...item, status: res.status } : item))
    );
    setToast(`อนุมัติ ${requestNo} แล้ว · กดปุ่ม "เบิก ERP" เพื่อตัดสต๊อก`);
    router.refresh();
  };

  const handleIssue = async (requestNo: string) => {
    const res = await issueMaterialRequest(requestNo);
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setRequests((prev) =>
      prev.map((item) =>
        item.id === requestNo ? { ...item, status: res.status, erpDocNo: res.erpDocNo } : item
      )
    );
    setToast(
      `เบิก ERP ${requestNo} แล้ว · อัปเดต ${res.ticketNo} (+฿${res.partsCostAdded.toLocaleString(
        'th-TH',
        { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      )}${res.ticketStatus === 'repairing' ? ' · กลับสู่กำลังซ่อม' : ''})`
    );
    router.refresh();
  };

  const handleReject = async (requestNo: string) => {
    const res = await rejectMaterialRequest(requestNo);
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setRequests((prev) =>
      prev.map((item) => (item.id === requestNo ? { ...item, status: res.status } : item))
    );
    setToast(`ปฏิเสธรายการ ${requestNo} เรียบร้อยแล้ว`);
    router.refresh();
  };

  const askConfirm = (action: RequestAction, row: MaterialRequestItem) => {
    setConfirm({ action, row });
    setConfirmOpen(true);
  };

  const closeConfirm = () => {
    if (!saving) setConfirmOpen(false);
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    const run = { approve: handleApprove, reject: handleReject, issue: handleIssue }[confirm.action];
    setSaving(true);
    try {
      await run(confirm.row.id);
    } catch {
      // The server may have saved it before the connection dropped.
      setToast(toastError('เชื่อมต่อไม่สำเร็จ กรุณารีเฟรชและตรวจสถานะก่อนลองใหม่'));
    } finally {
      setSaving(false);
      setConfirmOpen(false);
    }
  };

  const confirmDialog = confirm && (
    <Dialog
      open={confirmOpen}
      onClose={closeConfirm}
      maxWidth="xs"
      fullWidth
      aria-labelledby="mr-confirm-title"
      slotProps={{ paper: { sx: { borderRadius: '18px' } } }}
    >
      <DialogTitle id="mr-confirm-title" sx={{ pb: 1.5, fontWeight: 800, color: MC_COLORS.greenDark }}>
        {CONFIRM_TEXT[confirm.action].title}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: MC_COLORS.greenSoft }}>
          <Typography sx={{ fontSize: 15, fontWeight: 800, overflowWrap: 'anywhere' }}>
            {confirm.row.partName}
          </Typography>
          <Typography sx={{ fontSize: 14 }}>
            จำนวน {confirm.row.qty} {confirm.row.unit}
          </Typography>
          <Typography sx={{ fontSize: 14 }}>
            {confirm.row.id} · Job {confirm.row.jobId}
          </Typography>
          <Typography sx={{ fontSize: 14 }}>ผู้ขอ {confirm.row.requester}</Typography>
        </Box>
        <Typography
          sx={{
            mt: 1.5,
            fontSize: 13.5,
            color: confirm.action === 'approve' ? MC_COLORS.textSecondary : '#b91c1c',
          }}
        >
          {CONFIRM_TEXT[confirm.action].warning}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button autoFocus disabled={saving} onClick={closeConfirm} sx={{ ...mcOutlinedBtnSx, minHeight: 46, px: 2.5 }}>
          ยกเลิก
        </Button>
        <Button
          fullWidth
          variant="contained"
          loading={saving}
          onClick={handleConfirm}
          sx={{
            minHeight: 46,
            fontWeight: 800,
            borderRadius: '10px',
            // && outranks the theme's own button colors
            '&&:not(.Mui-disabled)': {
              color: '#ffffff',
              bgcolor: confirm.action === 'reject' ? '#b91c1c' : MC_COLORS.greenDark,
            },
          }}
        >
          {CONFIRM_TEXT[confirm.action].button}
        </Button>
      </DialogActions>
    </Dialog>
  );

  const pickerSx = {
    '& .MuiOutlinedInput-root': { borderRadius: isPhone ? '11px' : '10px' },
  };
  const jobPicker = (
    <Autocomplete
      fullWidth
      id="mr-job"
      size={isPhone ? 'medium' : 'small'}
      options={ticketOptions}
      value={ticketOptions.find((t) => t.id === jobId) ?? null}
      onChange={(_, ticket) => setJobId(ticket?.id ?? '')}
      getOptionLabel={(t) => `${t.id} · ${TICKET_STATUS_META[t.status].label}`}
      isOptionEqualToValue={(option, value) => option.id === value.id}
      noOptionsText="ไม่พบ Job"
      renderInput={(params) => <TextField {...params} placeholder="พิมพ์ค้นหา หรือเลือก Job" sx={pickerSx} />}
    />
  );
  const partPicker = (
    <Autocomplete
      fullWidth
      id="mr-part"
      size={isPhone ? 'medium' : 'small'}
      options={parts}
      value={parts.find((p) => p.id === partId) ?? null}
      onChange={(_, part) => setPartId(part?.id ?? '')}
      filterOptions={filterParts}
      getOptionLabel={(p) => p.name}
      isOptionEqualToValue={(option, value) => option.id === value.id}
      noOptionsText="ไม่พบอะไหล่"
      renderOption={({ key: _key, ...props }, p) => (
        <li {...props} key={p.id}>
          <div>
            {p.name}
            <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textSecondary }}>
              {p.code} · คงเหลือ {p.stockQty} {p.unit}
            </Typography>
          </div>
        </li>
      )}
      renderInput={(params) => <TextField {...params} placeholder="ชื่อ รหัส หรือบาร์โค้ด" sx={pickerSx} />}
    />
  );

  const statusBadgeSx = (status: MaterialRequestItem['status']) => ({
    display: 'inline-block',
    px: 1.25,
    py: 0.3,
    borderRadius: 99,
    fontSize: 11.5,
    fontWeight: 700,
    whiteSpace: 'nowrap',
    ...STATUS_COLORS[status],
  });

  const renderActions = (row: MaterialRequestItem) => (
    <Stack direction="row" spacing={1} alignItems="center">
      {row.status === 'รออนุมัติ' && (
        <>
          <Button
            size="small"
            startIcon={isPhone && <Iconify icon="mc:check" />}
            onClick={() => askConfirm('approve', row)}
            sx={{ bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontWeight: 700, borderRadius: '8px', whiteSpace: 'nowrap' }}
          >
            อนุมัติ
          </Button>
          <Button
            size="small"
            onClick={() => askConfirm('reject', row)}
            sx={{ bgcolor: '#fee2e2', color: '#b91c1c', fontWeight: 700, borderRadius: '8px', whiteSpace: 'nowrap' }}
          >
            ปฏิเสธ
          </Button>
        </>
      )}
      {row.status === 'อนุมัติแล้ว' && (
        <Button
          size="small"
          startIcon={isPhone && <Iconify icon="mc:box" />}
          onClick={() => askConfirm('issue', row)}
          sx={{ bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontWeight: 700, borderRadius: '8px', whiteSpace: 'nowrap' }}
        >
          เบิก ERP / ตัดสต๊อก
        </Button>
      )}
    </Stack>
  );

  const columns: GridColDef<MaterialRequestItem>[] = [
    {
      field: 'id',
      headerName: 'เลขที่',
      flex: 0.85,
      minWidth: 112,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{row.id}</Typography>
      ),
    },
    {
      field: 'jobId',
      headerName: 'Job',
      flex: 0.8,
      minWidth: 106,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700 }}>{row.jobId}</Typography>
      ),
    },
    {
      field: 'partName',
      headerName: 'อะไหล่ / ERP',
      flex: 1.35,
      minWidth: 150,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>{row.partName}</Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{row.partCode}</Typography>
        </Box>
      ),
    },
    {
      field: 'qty',
      headerName: 'จำนวน',
      flex: 0.6,
      minWidth: 64,
      renderCell: ({ row }) => `${row.qty} ${row.unit}`,
    },
    {
      field: 'requester',
      headerName: 'ผู้ขอ',
      flex: 0.85,
      minWidth: 88,
    },
    {
      field: 'status',
      headerName: 'สถานะ',
      flex: 0.78,
      minWidth: 94,
      renderCell: ({ row }) => (
        <Box component="span" sx={{ ...statusBadgeSx(row.status), display: 'inline-block' }}>
          {row.status}
        </Box>
      ),
    },
    {
      field: 'erpDocNo',
      headerName: 'ERP Document',
      flex: 0.85,
      minWidth: 104,
    },
    {
      field: 'actions',
      headerName: 'ดำเนินการ',
      flex: 1.5,
      minWidth: 226,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: ({ row }) => renderActions(row),
    },
  ];

  // The API lists oldest first; show the newest on top so a new request is never buried on a later page.
  const sortedRequests = [...requests].sort((a, b) =>
    b.id.localeCompare(a.id, undefined, { numeric: true })
  );

  const visibleColumns = canApprove
    ? columns
    : columns.filter((column) => column.field !== 'actions');

  if (isPhone) {
    const countOf = (status: MaterialRequestItem['status']) =>
      requests.filter((r) => r.status === status).length;
    const cards = sortedRequests.filter((r) => !statusFilter || r.status === statusFilter);
    // Approving the last card of a filtered page can leave that page empty.
    const page = Math.min(cardPage, Math.max(0, Math.ceil(cards.length / CARDS_PER_PAGE) - 1));
    const selectedPart = parts.find((p) => p.id === partId);
    const labelSx = { display: 'block', mb: 0.75, fontSize: 13, fontWeight: 700 };
    const inputSx = { borderRadius: '11px', '& .MuiOutlinedInput-root': { borderRadius: '11px' } };

    return (
      <McPageShell
        title={canApprove ? 'Material Request / ERP Approval' : 'Material Request'}
        subtitle="ขอเบิกอะไหล่ผ่าน ERP และติดตามการตัดสต๊อก"
      >
        <Box sx={{ ...mcCardSx, p: 1.75, mb: 1.5, background: 'linear-gradient(160deg, #f3f8f4, #fcfdfc)' }}>
          <Stack direction="row" justifyContent="space-between" spacing={1.5}>
            <Box>
              <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.06em' }}>
                MATERIAL REQUEST
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                {canCreate ? 'ขอเบิกอะไหล่ผ่าน ERP' : 'อนุมัติคำขอเบิกอะไหล่'}
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                {canCreate
                  ? 'ผูกเลข Job กับรหัสวัสดุและเอกสารเบิก เพื่อ Audit ย้อนหลัง'
                  : 'ตรวจสอบและอนุมัติรายการขอเบิกจากช่างผู้ซ่อม'}
              </Typography>
            </Box>
            <Box
              sx={{
                width: 42,
                height: 42,
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                borderRadius: '13px',
                color: '#a87500',
                bgcolor: MC_COLORS.yellowSoft,
                border: `1px solid ${MC_COLORS.yellowBorder}`,
              }}
            >
              <Iconify icon="mc:box" width={22} />
            </Box>
          </Stack>

          <Box sx={{ my: 1.5, display: 'grid', gap: 1, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            {STATUSES.slice(0, 3).map((status) => {
              const pending = status === 'รออนุมัติ';
              return (
                <Box
                  key={status}
                  sx={{
                    p: 1,
                    borderRadius: '12px',
                    bgcolor: pending ? MC_COLORS.yellowSoft : MC_COLORS.cardBg,
                    border: `1px solid ${pending ? MC_COLORS.yellowBorder : MC_COLORS.cardBorder}`,
                  }}
                >
                  <Typography sx={{ fontSize: 12, fontWeight: 600, color: MC_COLORS.textSecondary }}>
                    {status}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: 20,
                      fontWeight: 800,
                      lineHeight: 1.25,
                      color: pending ? '#9a6a00' : MC_COLORS.greenDark,
                    }}
                  >
                    {countOf(status)}
                  </Typography>
                </Box>
              );
            })}
          </Box>

          {canCreate && (
            <Button
              fullWidth
              variant="contained"
              startIcon={<Iconify icon="mingcute:add-line" />}
              onClick={() => setSheetOpen(true)}
              sx={{ ...mcPrimaryBtnSx, minHeight: 44 }}
            >
              ขอเบิกอะไหล่
            </Button>
          )}
        </Box>

        <PhoneChips
          value={statusFilter}
          options={[
            { key: null, label: 'ทั้งหมด', count: requests.length },
            ...STATUSES.map((status) => ({
              key: status,
              label: status,
              count: countOf(status),
              colors: STATUS_COLORS[status],
            })),
          ]}
          onChange={(status) => {
            setStatusFilter(status);
            setCardPage(0);
          }}
        />

        {cards.length === 0 && (
          <PhoneEmpty icon="mc:box">
            {statusFilter ? 'ไม่มีรายการในสถานะนี้' : 'ยังไม่มีรายการขอเบิก'}
          </PhoneEmpty>
        )}
        <Stack spacing={1.25}>
          {cards.slice(page * CARDS_PER_PAGE, (page + 1) * CARDS_PER_PAGE).map((row) => (
            <Box key={row.id} sx={{ ...mcCardSx, p: 1.75 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                <Typography sx={{ fontSize: 13, fontWeight: 800, color: MC_COLORS.greenText }}>{row.id}</Typography>
                <Box component="span" sx={statusBadgeSx(row.status)}>
                  {row.status}
                </Box>
              </Stack>
              <Typography sx={{ mt: 0.75, fontSize: 15, fontWeight: 800, overflowWrap: 'anywhere' }}>
                {row.partName}
              </Typography>
              <Typography sx={{ fontSize: 13, color: MC_COLORS.textSecondary }}>
                {row.partCode} ·{' '}
                <Box component="b" sx={{ color: MC_COLORS.textPrimary }}>
                  {row.qty} {row.unit}
                </Box>
              </Typography>
              <Stack direction="row" flexWrap="wrap" alignItems="center" sx={{ mt: 1, gap: 1 }}>
                <Box
                  component="span"
                  sx={{
                    px: 1,
                    py: 0.4,
                    gap: 0.5,
                    alignItems: 'center',
                    display: 'inline-flex',
                    fontSize: 12,
                    fontWeight: 700,
                    borderRadius: '8px',
                    color: MC_COLORS.greenText,
                    bgcolor: MC_COLORS.greenSoft,
                    border: `1px solid ${MC_COLORS.greenBorder}`,
                  }}
                >
                  <Iconify icon="mc:file" width={14} />
                  {row.jobId}
                </Box>
                <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                  ผู้ขอ {row.requester}
                </Typography>
              </Stack>
              {row.erpDocNo && row.erpDocNo !== '-' && (
                <Typography
                  sx={{
                    mt: 1,
                    px: 1.25,
                    py: 0.75,
                    fontSize: 12.5,
                    borderRadius: '9px',
                    bgcolor: MC_COLORS.pageBg,
                    border: `1px solid ${MC_COLORS.cardBorder}`,
                  }}
                >
                  <Iconify icon="mc:file" width={14} sx={{ mr: 0.5, verticalAlign: '-2px', color: MC_COLORS.textMuted }} />
                  เอกสาร ERP: <b>{row.erpDocNo}</b>
                </Typography>
              )}
              {row.note && row.note !== '-' && (
                <Typography sx={{ mt: 1, fontSize: 12.5, color: MC_COLORS.textSecondary, overflowWrap: 'anywhere' }}>
                  {row.note}
                </Typography>
              )}
              {canApprove && (row.status === 'รออนุมัติ' || row.status === 'อนุมัติแล้ว') && (
                <Box
                  sx={{
                    mt: 1.5,
                    pt: 1.5,
                    borderTop: `1px solid ${MC_COLORS.cardBorder}`,
                    '& .MuiButton-root': { minHeight: 44, px: 2 },
                    '& .MuiButton-root:first-of-type': { flexGrow: 1 },
                  }}
                >
                  {renderActions(row)}
                </Box>
              )}
            </Box>
          ))}
        </Stack>
        <PhonePager count={cards.length} page={page} perPage={CARDS_PER_PAGE} onChange={setCardPage} />

        {canCreate && (
          <PhoneSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            title="ขอเบิกอะไหล่"
            subtitle="เลือก Job และอะไหล่ ระบบจะผูกเอกสารเพื่อ Audit ย้อนหลัง"
            footer={
              <>
              <Button onClick={() => setSheetOpen(false)} sx={{ ...mcOutlinedBtnSx, minHeight: 46, flex: 1 }}>
                ยกเลิก
              </Button>
              <Button variant="contained" startIcon={<Iconify icon="mc:check" />} onClick={handleCreate} sx={{ ...mcPrimaryBtnSx, minHeight: 46, flex: 2 }}>
                สร้างรายการขอเบิก
              </Button>
              </>
            }
          >
              <Box>
                <Typography component="label" htmlFor="mr-job" sx={labelSx}>Job ที่เกี่ยวข้อง</Typography>
                {jobPicker}
              </Box>
              <Box>
                <Typography component="label" htmlFor="mr-part" sx={labelSx}>อะไหล่</Typography>
                {partPicker}
                {selectedPart && (
                  <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: MC_COLORS.textSecondary }}>
                    คงเหลือ {selectedPart.stockQty} {selectedPart.unit} · เกณฑ์ขั้นต่ำ {selectedPart.reorderPoint}{' '}
                    {selectedPart.unit}
                  </Typography>
                )}
              </Box>
              <Box>
                <Typography component="label" htmlFor="mr-qty" sx={labelSx}>จำนวน</Typography>
                <QtyStepper id="mr-qty" value={qty} onChange={(value) => setQty(Number(value) || 1)} />
              </Box>
              <Box>
                <Typography component="label" htmlFor="mr-note" sx={labelSx}>หมายเหตุ (ถ้ามี)</Typography>
                <TextField
                  id="mr-note"
                  fullWidth
                  multiline
                  rows={2}
                  placeholder="เหตุผลหรือรายละเอียดการใช้งาน"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  sx={inputSx}
                />
              </Box>
          </PhoneSheet>
        )}

        {confirmDialog}
        {/* At the top so it never covers the sheet's buttons. */}
        <McToast message={toast} onClose={() => setToast(null)} />
      </McPageShell>
    );
  }

  return (
    <McPageShell
      title={canApprove ? 'Material Request / ERP Approval' : 'Material Request'}
      subtitle={
        canCreate
          ? 'ขอเบิกอะไหล่ผ่าน ERP และติดตามการตัดสต๊อก'
          : 'ตรวจสอบและอนุมัติรายการขอเบิกอะไหล่'
      }
    >
      {/* Create request form matching 19.png — technicians/admin only */}
      {canCreate && (
        <Box sx={{ ...mcCardSx, p: { xs: 2, md: 2.5 }, mb: 2.5 }}>
          <Box sx={{ mb: 1.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
              ขอเบิกอะไหล่ผ่าน ERP
            </Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ผูกเลข Job กับรหัสวัสดุและเอกสารเบิกเพื่อ Audit ย้อนหลัง
            </Typography>
          </Box>

          <Grid container spacing={1.5} alignItems="flex-end">
            <Grid size={{ xs: 12, sm: 6, lg: 2.8 }}>
              <Typography component="label" htmlFor="mr-job" variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>Job</Typography>
              {jobPicker}
            </Grid>

            <Grid size={{ xs: 12, sm: 6, lg: 2.8 }}>
              <Typography component="label" htmlFor="mr-part" variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>อะไหล่</Typography>
              {partPicker}
            </Grid>

            <Grid size={{ xs: 6, lg: 1.2 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>จำนวน</Typography>
              <TextField
                fullWidth
                size="small"
                type="number"
                value={qty}
                onChange={(e) => setQty(Number(e.target.value) || 1)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            </Grid>

            <Grid size={{ xs: 6, lg: 2.4 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>หมายเหตุ</Typography>
              <TextField
                fullWidth
                size="small"
                placeholder="เหตุผลหรือรายละเอียด"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
              />
            </Grid>

            <Grid size={{ xs: 12, lg: 2.8 }}>
              <Button fullWidth variant="contained" onClick={handleCreate} sx={{ ...mcPrimaryBtnSx, py: 1.1 }}>
                สร้างรายการขอเบิก
              </Button>
            </Grid>
          </Grid>
        </Box>
      )}

      <McSectionCard
        title={canApprove ? 'รายการขอเบิกและอนุมัติ' : 'รายการขอเบิก'}
        subtitle={
          canApprove
            ? 'Request → Approval → ERP Issue → บันทึกกลับเข้า Job'
            : 'ติดตามสถานะรายการขอเบิก'
        }
      >
        <DataGrid
          rows={sortedRequests}
          columns={visibleColumns}
          getRowId={(row) => row.id}
          autoHeight
          disableRowSelectionOnClick
          showToolbar={false}
          rowHeight={64}
          columnHeaderHeight={44}
          pageSizeOptions={[10, 25, 50]}
          initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
          sx={mcDataGridSx}
          localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ยังไม่มีรายการขอเบิก' }}
        />
      </McSectionCard>

      {confirmDialog}
      <McToast message={toast} onClose={() => setToast(null)} />
    </McPageShell>
  );
}
