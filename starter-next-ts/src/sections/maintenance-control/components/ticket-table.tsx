'use client';

import type { RepairTicket } from '../mock-data';

import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';

import { StatusPill } from './status-legend';
import { MC_COLORS, mcOutlinedBtnSx } from '../theme';
import { useMcCurrentUser } from '../context/current-user-context';
import { isOpen, canHandleTickets } from '../repair-tickets/shared/utils';

// ----------------------------------------------------------------------

type TicketTableProps = {
  tickets: RepairTicket[];
  onAction: (ticket: RepairTicket) => void;
};

export function McTicketTable({
  tickets,
  onAction,
}: TicketTableProps) {
  const canHandle = canHandleTickets(useMcCurrentUser());

  return (
    <TableContainer>
      <Table sx={{ minWidth: 980 }}>
        <TableHead>
          <TableRow sx={{ bgcolor: MC_COLORS.greenTableHead }}>
            {[
              'เลขที่งาน / วันที่',
              'คิวปัจจุบัน',
              'ผู้แจ้ง',
              'ประเภทงาน',
              'ปัญหาที่พบ',
              'สถานที่',
              'ระยะเวลา',
              'สถานะ',
              'ดำเนินการ',
            ].map((head) => (
              <TableCell
                key={head}
                sx={{
                  fontWeight: 700,
                  fontSize: 13,
                  color: MC_COLORS.textPrimary,
                  borderBottom: `1px solid ${MC_COLORS.greenBorder}`,
                  py: 1.75,
                  whiteSpace: 'nowrap',
                }}
              >
                {head}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {tickets.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} align="center" sx={{ py: 6, color: MC_COLORS.textMuted }}>
                ไม่พบใบแจ้งซ่อมตามเงื่อนไขที่เลือก
              </TableCell>
            </TableRow>
          ) : (
            tickets.map((row) => {
              const isOverdueRow = Boolean(row.carriedOver) && row.status !== 'closed' && row.status !== 'cancelled';
              const canAct = canHandle && isOpen(row);
              return (
                <TableRow
                  key={row.id}
                  onClick={() => onAction(row)}
                  sx={{
                    cursor: 'pointer',
                    bgcolor: isOverdueRow ? MC_COLORS.overdueBg : '#ffffff',
                    '&:hover': {
                      bgcolor: isOverdueRow ? '#fce4e4' : '#f7fbf8',
                    },
                    '& td': {
                      borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                      py: 2,
                      verticalAlign: 'middle',
                    },
                  }}
                >
                  <TableCell>
                    <Typography sx={{ fontWeight: 800, fontSize: 14, color: MC_COLORS.greenDark }}>
                      {row.id}
                    </Typography>
                    {row.carriedOver && row.status !== 'closed' && row.status !== 'cancelled' && (
                      <Box
                        sx={{
                          display: 'inline-block',
                          mt: 0.5,
                          px: 1,
                          py: 0.25,
                          borderRadius: 99,
                          bgcolor: MC_COLORS.overdueBadge,
                          color: '#ffffff',
                          fontSize: 10.5,
                          fontWeight: 700,
                        }}
                      >
                        งานค้างยกมาจากเดือนก่อน
                      </Box>
                    )}
                    <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textMuted, mt: 0.5 }}>
                      {row.createdShort}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Box
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        px: 1.5,
                        py: 0.5,
                        borderRadius: 99,
                        bgcolor: row.queueNo ? MC_COLORS.greenSoft : '#eef1ef',
                        color: row.queueNo ? MC_COLORS.greenText : MC_COLORS.textSecondary,
                        fontSize: 12,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {row.queueNo ? `คิว ${row.queueNo}` : 'ปิดคิว'}
                    </Box>
                    {!row.queueNo && (
                      <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textMuted, mt: 0.4 }}>
                        ปิดงานแล้ว
                      </Typography>
                    )}
                  </TableCell>

                  <TableCell>
                    <Typography sx={{ fontWeight: 700, fontSize: 13.5, color: MC_COLORS.textPrimary }}>
                      {row.reporterName}
                    </Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                      {row.reporterDept}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Box
                      sx={{
                        display: 'inline-block',
                        px: 1.25,
                        py: 0.35,
                        borderRadius: 99,
                        bgcolor: '#edf6f0',
                        border: `1px solid ${MC_COLORS.greenBorder}`,
                        color: MC_COLORS.greenText,
                        fontSize: 11.5,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {row.category}
                    </Box>
                    <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textSecondary, mt: 0.4 }}>
                      {row.section}
                    </Typography>
                  </TableCell>

                  <TableCell sx={{ maxWidth: 260 }}>
                    <Typography sx={{ fontWeight: 600, fontSize: 13.5, color: MC_COLORS.textPrimary }}>
                      {row.issue}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Typography sx={{ fontSize: 13, color: MC_COLORS.textSecondary, whiteSpace: 'nowrap' }}>
                      {row.location || '-'}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Typography sx={{ fontWeight: 700, fontSize: 13.5, color: MC_COLORS.textPrimary, whiteSpace: 'nowrap' }}>
                      {row.durationText}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Stack spacing={0.5} alignItems="flex-start">
                      <StatusPill status={row.status} />
                      {row.status === 'closed' && row.closerName && (
                        <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, pl: 0.25 }}>
                          ผู้ปิดงาน {row.closerName}
                        </Typography>
                      )}
                    </Stack>
                  </TableCell>

                  <TableCell>
                    {canAct ? (
                      <Button
                        size="small"
                        onClick={() => onAction(row)}
                        sx={{
                          bgcolor: MC_COLORS.yellowSoft,
                          border: `1px solid ${MC_COLORS.yellowBorder}`,
                          color: MC_COLORS.yellowText,
                          fontWeight: 700,
                          borderRadius: '10px',
                          px: 1.75,
                          py: 0.75,
                          whiteSpace: 'nowrap',
                          '&:hover': { bgcolor: '#ffefc2' },
                        }}
                      >
                        {row.status === 'waiting' ? 'รับงาน' : 'อัปเดตงาน'}
                      </Button>
                    ) : (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => onAction(row)}
                        sx={{ ...mcOutlinedBtnSx, px: 1.75, py: 0.65, whiteSpace: 'nowrap' }}
                      >
                        ดูสถานะ
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
