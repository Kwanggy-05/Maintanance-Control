'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { RepairTicket } from '../mock-data';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import { DataGrid } from '@mui/x-data-grid';
import Typography from '@mui/material/Typography';

import { StatusPill } from './status-legend';
import { isOpen } from '../repair-tickets/shared/utils';
import { useMcCurrentUser } from '../context/current-user-context';
import { canAssignTickets, canHandleTickets } from '../permissions';
import {
  MC_COLORS,
  mcDataGridSx,
  mcOutlinedBtnSx,
  mcDataGridLocaleText,
} from '../theme';

// ----------------------------------------------------------------------

// ระยะขอบแคบกว่าตารางอื่น เพื่อให้ทุกคอลัมน์พอดีจอ desktop (1280px ขึ้นไป) โดยไม่ต้องเลื่อนแนวนอน
const compactGridSx = {
  ...mcDataGridSx,
  '& .MuiDataGrid-columnHeaders .MuiDataGrid-columnHeader': { px: 1 },
  '& .MuiDataGrid-row .MuiDataGrid-cell': { px: 1, py: 0.5 },
};

// ตัดที่ 2 บรรทัด (DataGrid ตั้ง white-space: nowrap ไว้ที่ cell จึงต้องเปิดให้ขึ้นบรรทัดใหม่เอง)
const clampTwoLines = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  whiteSpace: 'normal',
  overflowWrap: 'anywhere',
};

type TicketTableProps = {
  tickets: RepairTicket[];
  onAction: (ticket: RepairTicket) => void;
};

export function McTicketTable({ tickets, onAction }: TicketTableProps) {
  const user = useMcCurrentUser();
  const canHandle = canHandleTickets(user);
  const canAssign = canAssignTickets(user);

  const columns: GridColDef<RepairTicket>[] = [
    {
      field: 'id',
      headerName: 'เลขที่งาน / วันที่',
      flex: 1.25,
      minWidth: 130,
      renderCell: ({ row }) => {
        const showOverdue = Boolean(row.carriedOver) && row.status !== 'closed' && row.status !== 'cancelled';
        return (
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800, fontSize: 13, color: MC_COLORS.greenDark, whiteSpace: 'nowrap' }}>
              {row.id}
            </Typography>
            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mt: 0.25 }}>
              <Typography
                variant="caption"
                sx={{ color: MC_COLORS.textMuted, fontSize: 11.5, whiteSpace: 'nowrap' }}
              >
                {row.createdShort}
              </Typography>
              {showOverdue && (
                <Box
                  title="งานค้างยกมาจากเดือนก่อน"
                  sx={{
                    px: 0.5,
                    borderRadius: 99,
                    bgcolor: MC_COLORS.danger,
                    color: '#ffffff',
                    fontSize: 10,
                    fontWeight: 700,
                    lineHeight: 1.6,
                    whiteSpace: 'nowrap',
                  }}
                >
                  ค้าง
                </Box>
              )}
            </Stack>
          </Box>
        );
      },
    },
    {
      field: 'queueNo',
      headerName: 'คิว',
      flex: 0.65,
      minWidth: 66,
      sortable: false,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              px: 1,
              py: 0.25,
              borderRadius: 99,
              bgcolor: row.queueNo ? MC_COLORS.greenSoft : MC_COLORS.neutralSoft,
              color: row.queueNo ? MC_COLORS.greenText : MC_COLORS.textSecondary,
              fontSize: 11.5,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            {row.queueNo ? `คิว ${row.queueNo}` : 'ปิดคิว'}
          </Box>
        </Box>
      ),
    },
    {
      field: 'reporterName',
      headerName: 'ผู้แจ้ง',
      flex: 1.1,
      minWidth: 92,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography
            title={row.reporterName}
            sx={{
              fontWeight: 700,
              fontSize: 13,
              lineHeight: 1.3,
              color: MC_COLORS.textPrimary,
              ...clampTwoLines,
            }}
          >
            {row.reporterName}
          </Typography>
          <Typography variant="caption" noWrap title={row.reporterDept} sx={{ display: 'block', color: MC_COLORS.textSecondary }}>
            {row.reporterDept}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'category',
      headerName: 'ประเภทงาน',
      flex: 1.4,
      minWidth: 114,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Box
            sx={{
              display: 'inline-block',
              maxWidth: '100%',
              px: 1,
              py: 0.15,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              verticalAlign: 'top',
              borderRadius: 99,
              bgcolor: MC_COLORS.greenSoft,
              border: `1px solid ${MC_COLORS.greenBorder}`,
              color: MC_COLORS.greenText,
              fontSize: 11.5,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
            title={row.category}
          >
            {row.category}
          </Box>
          <Typography
            variant="caption"
            title={row.section}
            sx={{
              color: MC_COLORS.textSecondary,
              mt: 0.25,
              fontSize: 11.5,
              lineHeight: 1.3,
              ...clampTwoLines,
            }}
          >
            {row.section}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'issue',
      headerName: 'ปัญหาที่พบ',
      flex: 2.2,
      minWidth: 112,
      renderCell: ({ row }) => (
        <Typography
          noWrap
          title={row.issue}
          sx={{
            fontWeight: 600,
            fontSize: 13,
            color: MC_COLORS.textPrimary,
            lineHeight: 1.4,
            width: '100%',
          }}
        >
          {row.issue}
        </Typography>
      ),
    },
    {
      field: 'location',
      headerName: 'สถานที่',
      flex: 1.4,
      minWidth: 100,
      renderCell: ({ row }) => (
        <Typography
          title={row.location || '-'}
          sx={{
            fontSize: 12.5,
            lineHeight: 1.4,
            color: MC_COLORS.textSecondary,
            ...clampTwoLines,
          }}
        >
          {row.location || '-'}
        </Typography>
      ),
    },
    {
      field: 'durationText',
      headerName: 'ระยะเวลา',
      flex: 0.9,
      minWidth: 72,
      sortable: false,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 700, fontSize: 12.5, lineHeight: 1.35, color: MC_COLORS.textPrimary, whiteSpace: 'normal' }}>
          {row.durationText}
        </Typography>
      ),
    },
    {
      field: 'status',
      headerName: 'สถานะ',
      flex: 1.5,
      minWidth: 118,
      sortable: false,
      renderCell: ({ row }) => (
        <Stack spacing={0.25} alignItems="flex-start" sx={{ minWidth: 0 }}>
          <StatusPill status={row.status} wrap />
          {row.status === 'closed' && row.closerName && (
            <Typography variant="caption" noWrap title={row.closerName} sx={{ color: MC_COLORS.textSecondary, pl: 0.25, maxWidth: '100%' }}>
              ผู้ปิดงาน {row.closerName}
            </Typography>
          )}
        </Stack>
      ),
    },
    {
      field: 'actions',
      headerName: 'ดำเนินการ',
      flex: 1,
      minWidth: 94,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: ({ row }) => {
        const canAct = isOpen(row) && (canHandle || canAssign);
        return canAct ? (
          <Button
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onAction(row);
            }}
            sx={{
              bgcolor: MC_COLORS.yellowSoft,
              border: `1px solid ${MC_COLORS.yellowBorder}`,
              color: MC_COLORS.yellowText,
              fontWeight: 700,
              borderRadius: '10px',
              px: 1,
              py: 0.4,
              fontSize: 12.5,
              whiteSpace: 'nowrap',
              '&:hover': { bgcolor: '#ffefc2' },
            }}
          >
            {canHandle ? (row.status === 'waiting' ? 'รับงาน' : 'อัปเดตงาน') : 'มอบหมาย'}
          </Button>
        ) : (
          <Button
            size="small"
            variant="outlined"
            onClick={(e) => {
              e.stopPropagation();
              onAction(row);
            }}
            sx={{ ...mcOutlinedBtnSx, px: 1, py: 0.35, fontSize: 12.5, whiteSpace: 'nowrap' }}
          >
            ดูสถานะ
          </Button>
        );
      },
    },
  ];

  return (
    <DataGrid
      rows={tickets}
      columns={columns}
      getRowId={(row) => row.id}
      autoHeight
      disableRowSelectionOnClick
      showToolbar={false}
      rowHeight={60}
      columnHeaderHeight={40}
      pageSizeOptions={[10, 25, 50]}
      initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
      onRowClick={(params) => onAction(params.row)}
      getRowClassName={({ row }) => {
        const overdue = Boolean(row.carriedOver) && row.status !== 'closed' && row.status !== 'cancelled';
        return `${overdue ? 'mc-row-danger ' : ''}mc-row-interactive`;
      }}
      sx={compactGridSx}
      localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ไม่พบใบแจ้งซ่อมตามเงื่อนไขที่เลือก' }}
    />
  );
}
