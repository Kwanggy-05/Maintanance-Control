'use client';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DialogContent from '@mui/material/DialogContent';

import { Iconify } from 'src/components/iconify';

import type { RepairTicket } from '../mock-data';
import {
  MC_COLORS,
  TICKET_STATUS_META,
  type TicketStatus,
  mcDarkBtnSx,
  mcOutlinedBtnSx,
} from '../theme';
import { StatusPill } from './status-legend';

// ----------------------------------------------------------------------

type Props = {
  ticket: RepairTicket | null;
  onClose: () => void;
  onUpdateStatus?: (id: string, status: TicketStatus) => void;
};

export function TicketDetailModal({ ticket, onClose, onUpdateStatus }: Props) {
  const [nextStatus, setNextStatus] = useState<TicketStatus>('accepted');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (ticket) {
      setNextStatus(ticket.status);
      setNote('');
    }
  }, [ticket]);

  if (!ticket) return null;

  return (
    <Dialog
      open={Boolean(ticket)}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{ sx: { borderRadius: '20px' } }}
    >
      <Box
        sx={{
          px: 3,
          py: 2,
          borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
            {ticket.id}
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            {ticket.category} · {ticket.section}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <StatusPill status={ticket.status} />
          <IconButton size="small" onClick={onClose}>
            <Iconify icon="mingcute:close-line" width={20} />
          </IconButton>
        </Stack>
      </Box>

      <DialogContent sx={{ p: 3 }}>
        <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
          <Grid size={{ xs: 6 }}>
            <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: '#f5f7f6' }}>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                วันที่แจ้ง
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {ticket.createdAt}
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 6 }}>
            <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: '#f5f7f6' }}>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                ผู้แจ้ง / แผนก
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {ticket.reporterName} · {ticket.reporterDept}
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 6 }}>
            <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: '#f5f7f6' }}>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                สถานที่ / อุปกรณ์
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {ticket.location || '-'}
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 6 }}>
            <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: '#f5f7f6' }}>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                ช่างผู้รับงาน
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {ticket.technicianName || '-'}
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: '#f5f7f6' }}>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                ปัญหาที่พบ
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {ticket.issue}
              </Typography>
            </Box>
          </Grid>
        </Grid>

        {onUpdateStatus && (
          <Stack spacing={1.5} sx={{ pt: 2, borderTop: `1px solid ${MC_COLORS.cardBorder}` }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              อัปเดตสถานะงานซ่อม
            </Typography>
            <Select
              size="small"
              fullWidth
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as TicketStatus)}
              sx={{ borderRadius: '10px' }}
            >
              {(Object.keys(TICKET_STATUS_META) as TicketStatus[]).map((key) => (
                <MenuItem key={key} value={key}>
                  {TICKET_STATUS_META[key].label}
                </MenuItem>
              ))}
            </Select>
            <TextField
              fullWidth
              multiline
              rows={2}
              placeholder="บันทึกหมายเหตุการดำเนินการ (จำลอง)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            />
          </Stack>
        )}

        <Stack direction="row" spacing={1.25} justifyContent="flex-end" sx={{ mt: 3 }}>
          <Button variant="outlined" onClick={onClose} sx={mcOutlinedBtnSx}>
            ปิดหน้าต่าง
          </Button>
          {onUpdateStatus && (
            <Button
              variant="contained"
              onClick={() => {
                onUpdateStatus(ticket.id, nextStatus);
                onClose();
              }}
              sx={mcDarkBtnSx}
            >
              บันทึกสถานะ
            </Button>
          )}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
