'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { RepairTicket, SparePartItem, MaterialRequestItem } from './mock-data';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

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

import { McPageShell } from './components/mc-shell';
import { canApproveMaterialRequests } from './permissions';
import { useMcCurrentUser } from './context/current-user-context';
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
  TICKET_STATUS_META,
  mcDataGridLocaleText,
} from './theme';

// ----------------------------------------------------------------------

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
  const [requests, setRequests] = useState<MaterialRequestItem[]>(initialRequests);
  const mtTickets = tickets.filter((t) => t.id.startsWith('MT-'));
  const preselectedTicket = mtTickets.find((t) => t.id === initialTicketNo);
  const [jobId, setJobId] = useState(preselectedTicket?.id ?? '');
  const [partId, setPartId] = useState('');
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const ticketOptions = [...mtTickets].sort((a, b) => {
    const aClosed = a.status === 'closed' || a.status === 'cancelled';
    const bClosed = b.status === 'closed' || b.status === 'cancelled';
    if (aClosed !== bClosed) return aClosed ? 1 : -1;
    if (a.status === 'waiting_parts' && b.status !== 'waiting_parts') return -1;
    if (b.status === 'waiting_parts' && a.status !== 'waiting_parts') return 1;
    return 0;
  });

  const handleCreate = async () => {
    if (!mtTickets.length || !parts.length) {
      setToast('ไม่มีข้อมูล Job MT หรืออะไหล่ในฐานข้อมูล');
      return;
    }
    if (!jobId) {
      setToast('กรุณาเลือก Job');
      return;
    }
    if (!partId) {
      setToast('กรุณาเลือกอะไหล่');
      return;
    }
    const part = parts.find((p) => p.id === partId);
    const ticket = mtTickets.find((t) => t.id === jobId);
    if (!part || !ticket) {
      setToast('ไม่พบ Job หรืออะไหล่ที่เลือก');
      return;
    }
    const res = await createMaterialRequest({
      ticketNo: ticket.id,
      partId: part.id,
      qty: Math.max(1, qty),
      note,
    });
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    setRequests((prev) => [res.item, ...prev]);
    setNote('');
    setQty(1);
    setToast(`สร้างรายการขอเบิก ${res.item.id} เรียบร้อยแล้ว`);
    router.refresh();
  };

  const handleApprove = async (requestNo: string) => {
    const res = await approveMaterialRequest(requestNo);
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    setRequests((prev) =>
      prev.map((item) =>
        item.id === requestNo ? { ...item, status: res.status, erpDocNo: res.erpDocNo } : item
      )
    );
    setToast(
      `อนุมัติและเบิก ERP ${requestNo} แล้ว · อัปเดต ${res.ticketNo} (+฿${res.partsCostAdded.toLocaleString(
        'th-TH',
        { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      )}${res.ticketStatus === 'repairing' ? ' · กลับสู่กำลังซ่อม' : ''})`
    );
    router.refresh();
  };

  const handleIssue = async (requestNo: string) => {
    const res = await issueMaterialRequest(requestNo);
    if (!res.ok) {
      setToast(res.error);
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
      setToast(res.error);
      return;
    }
    setRequests((prev) =>
      prev.map((item) => (item.id === requestNo ? { ...item, status: res.status } : item))
    );
    setToast(`ปฏิเสธรายการ ${requestNo} เรียบร้อยแล้ว`);
    router.refresh();
  };

  const statusBadgeSx = (status: MaterialRequestItem['status']) => ({
    display: 'inline-block',
    px: 1.25,
    py: 0.3,
    borderRadius: 99,
    fontSize: 11.5,
    fontWeight: 700,
    whiteSpace: 'nowrap',
    bgcolor:
      status === 'เบิก ERP แล้ว'
        ? '#dcfce7'
        : status === 'อนุมัติแล้ว'
          ? '#dbeafe'
          : status === 'ปฏิเสธ'
            ? '#fee2e2'
            : '#fef3c7',
    color:
      status === 'เบิก ERP แล้ว'
        ? '#15803d'
        : status === 'อนุมัติแล้ว'
          ? '#1d4ed8'
          : status === 'ปฏิเสธ'
            ? '#b91c1c'
            : '#92400e',
  });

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
      renderCell: ({ row }) => (
        <Stack direction="row" spacing={1} alignItems="center">
          {row.status === 'รออนุมัติ' && (
            <>
              <Button
                size="small"
                onClick={() => handleApprove(row.id)}
                sx={{ bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontWeight: 700, borderRadius: '8px', whiteSpace: 'nowrap' }}
              >
                อนุมัติ + เบิก ERP
              </Button>
              <Button
                size="small"
                onClick={() => handleReject(row.id)}
                sx={{ bgcolor: '#fee2e2', color: '#b91c1c', fontWeight: 700, borderRadius: '8px', whiteSpace: 'nowrap' }}
              >
                ปฏิเสธ
              </Button>
            </>
          )}
          {row.status === 'อนุมัติแล้ว' && (
            <>
              <Button
                size="small"
                onClick={() => handleIssue(row.id)}
                sx={{ bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontWeight: 700, borderRadius: '8px', whiteSpace: 'nowrap' }}
              >
                เบิก ERP / ตัดสต๊อก
              </Button>
              <Button
                size="small"
                onClick={() => handleReject(row.id)}
                sx={{ bgcolor: '#fee2e2', color: '#b91c1c', fontWeight: 700, borderRadius: '8px', whiteSpace: 'nowrap' }}
              >
                ปฏิเสธ
              </Button>
            </>
          )}
        </Stack>
      ),
    },
  ];

  const visibleColumns = canApprove
    ? columns
    : columns.filter((column) => column.field !== 'actions');

  return (
    <McPageShell
      title={canApprove ? 'Material Request / ERP Approval' : 'Material Request'}
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* Form card matching 19.png */}
      <Box sx={{ ...mcCardSx, p: 3, mb: 2.5 }}>
        <Grid container spacing={2} alignItems="flex-end">
          <Grid size={{ xs: 12, lg: 2.6 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.06em' }}>
              MATERIAL REQUEST
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, mt: 0.25 }}>
              ขอเบิกอะไหล่ผ่าน ERP
            </Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ผูกเลข Job กับรหัสวัสดุและเอกสารเบิก เพื่อ Audit ย้อนหลัง
            </Typography>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, lg: 2.2 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>Job</Typography>
            <Select
              fullWidth
              size="small"
              displayEmpty
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              sx={{ borderRadius: '10px' }}
            >
              <MenuItem value="">เลือก Job</MenuItem>
              {ticketOptions.map((t) => (
                <MenuItem key={t.id} value={t.id}>
                  {t.id} · {TICKET_STATUS_META[t.status].label}
                </MenuItem>
              ))}
            </Select>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, lg: 2.2 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>อะไหล่</Typography>
            <Select
              fullWidth
              size="small"
              displayEmpty
              value={partId}
              onChange={(e) => setPartId(e.target.value)}
              sx={{ borderRadius: '10px' }}
            >
              <MenuItem value="">เลือกอะไหล่</MenuItem>
              {parts.map((p) => (
                <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
              ))}
            </Select>
          </Grid>

          <Grid size={{ xs: 6, lg: 1.1 }}>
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

          <Grid size={{ xs: 6, lg: 1.9 }}>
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

          <Grid size={{ xs: 12, lg: 2 }}>
            <Button fullWidth variant="contained" onClick={handleCreate} sx={{ ...mcPrimaryBtnSx, py: 1.1 }}>
              สร้างรายการขอเบิก
            </Button>
          </Grid>
        </Grid>
      </Box>

      {/* Request table matching 19.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Box sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            {canApprove ? 'รายการขอเบิกและอนุมัติ' : 'รายการขอเบิก'}
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            {canApprove
              ? 'Request → Approval → ERP Issue → บันทึกกลับเข้า Job'
              : 'ติดตามสถานะรายการขอเบิก'}
          </Typography>
        </Box>

        <DataGrid
          rows={requests}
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
      </Box>

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
