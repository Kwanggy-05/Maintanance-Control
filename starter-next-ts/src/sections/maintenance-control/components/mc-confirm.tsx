'use client';

import { useId, useRef, useState } from 'react';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';

import { MC_COLORS, mcOutlinedBtnSx } from '../theme';

// ----------------------------------------------------------------------

export type McConfirmRequest = {
  title: string;
  /** What the action is about to touch, so a wrong pick is easy to spot. */
  subject: string;
  details?: string[];
  note?: string;
  /** Shows the note in red: the action cannot be taken back. */
  noteIsWarning?: boolean;
  confirmLabel: string;
  /** Red confirm button, for actions that cancel, reject or suspend. */
  danger?: boolean;
  /** Reports its own errors; the dialog closes once it settles. */
  onConfirm: () => Promise<void>;
};

/** Approving or rejecting a cancel request reads the same on the list and in the ticket. */
export function cancelReviewConfirm(
  decision: 'approve' | 'reject',
  request: { ticketNo: string; issue: string; reason: string; requestedByName: string }
): Omit<McConfirmRequest, 'onConfirm'> {
  const approve = decision === 'approve';
  return {
    title: approve ? 'อนุมัติยกเลิกใบงานนี้?' : 'ไม่อนุมัติคำขอยกเลิกนี้?',
    subject: `ใบงาน ${request.ticketNo}`,
    details: [request.issue, `เหตุผล: ${request.reason}`, `ผู้ขอ ${request.requestedByName}`],
    note: approve
      ? 'ใบงานจะถูกยกเลิกทันที เปลี่ยนกลับไม่ได้'
      : 'ใบงานจะกลับไปซ่อมต่อในสถานะเดิม',
    noteIsWarning: approve,
    confirmLabel: approve ? 'ยืนยันอนุมัติยกเลิก' : 'ยืนยันไม่อนุมัติ',
    // Matches the buttons that open it: approve is green, reject is red.
    danger: !approve,
  };
}

/** The one "are you sure?" dialog used on every page. Render `confirmDialog` once in the view. */
export function useMcConfirm() {
  const titleId = useId();
  // Kept after closing, so the text does not vanish while the dialog fades out.
  const [request, setRequest] = useState<McConfirmRequest | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // State only updates on the next render; this stops a second click before then.
  const runningRef = useRef(false);

  const askConfirm = (next: McConfirmRequest) => {
    setRequest(next);
    setOpen(true);
  };

  const close = () => {
    if (!saving) setOpen(false);
  };

  const handleConfirm = async () => {
    // `open` is false while the dialog fades out, when the button can still be clicked.
    if (!request || !open || runningRef.current) return;
    runningRef.current = true;
    setSaving(true);
    try {
      await request.onConfirm();
    } finally {
      runningRef.current = false;
      setSaving(false);
      setOpen(false);
    }
  };

  const confirmDialog = request && (
    <Dialog
      open={open}
      onClose={close}
      maxWidth="xs"
      fullWidth
      aria-labelledby={titleId}
      slotProps={{ paper: { sx: { borderRadius: '18px' } } }}
    >
      <DialogTitle id={titleId} sx={{ pb: 1.5, fontWeight: 800, color: MC_COLORS.greenDark }}>
        {request.title}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: MC_COLORS.greenSoft }}>
          <Typography sx={{ fontSize: 15, fontWeight: 800, overflowWrap: 'anywhere' }}>
            {request.subject}
          </Typography>
          {request.details?.map((line, index) => (
            <Typography key={index} sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>
              {line}
            </Typography>
          ))}
        </Box>
        {request.note && (
          <Typography
            sx={{
              mt: 1.5,
              fontSize: 13.5,
              color: request.noteIsWarning ? MC_COLORS.danger : MC_COLORS.textSecondary,
            }}
          >
            {request.note}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button
          autoFocus
          disabled={saving}
          onClick={close}
          sx={{ ...mcOutlinedBtnSx, minHeight: 46, px: 2.5, whiteSpace: 'nowrap' }}
        >
          ย้อนกลับ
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
              bgcolor: request.danger ? MC_COLORS.danger : MC_COLORS.greenDark,
            },
          }}
        >
          {request.confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );

  return { askConfirm, confirmDialog };
}
