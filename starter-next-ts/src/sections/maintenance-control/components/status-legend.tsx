'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Collapse from '@mui/material/Collapse';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS, type TicketStatus, TICKET_STATUS_META } from '../theme';

// ----------------------------------------------------------------------

const LEGEND_ORDER: TicketStatus[] = [
  'waiting',
  'accepted',
  'repairing',
  'waiting_parts',
  'waiting_vendor',
  'done',
  'pending_cancel',
  'closed',
  'cancelled',
];

export function StatusLegend() {
  const [open, setOpen] = useState(false);

  return (
    <Box sx={{ mb: 2 }}>
      <Box
        component="button"
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        sx={{
          all: 'unset',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.75,
          cursor: 'pointer',
          color: MC_COLORS.textSecondary,
          fontSize: 13,
          fontWeight: 600,
          '&:hover': { color: MC_COLORS.textPrimary },
        }}
      >
        <Iconify
          icon={open ? 'eva:arrow-ios-downward-fill' : 'eva:arrow-ios-forward-fill'}
          width={14}
        />
        ความหมายสีสถานะ
      </Box>

      <Collapse in={open}>
        <Stack
          direction="row"
          spacing={1.25}
          flexWrap="wrap"
          useFlexGap
          sx={{
            mt: 1.25,
            p: 1.5,
            bgcolor: '#ffffff',
            borderRadius: '12px',
            border: `1px solid ${MC_COLORS.cardBorder}`,
          }}
        >
          {LEGEND_ORDER.map((status) => {
            const meta = TICKET_STATUS_META[status];
            return (
              <Stack
                key={status}
                direction="row"
                spacing={0.75}
                alignItems="center"
                sx={{
                  px: 1.25,
                  py: 0.4,
                  borderRadius: 99,
                  bgcolor: meta.bgColor,
                  border: `1px solid ${meta.borderColor}`,
                }}
              >
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    bgcolor: meta.dotColor,
                  }}
                />
                <Typography sx={{ fontSize: 12, fontWeight: 600, color: meta.textColor }}>
                  {meta.label}
                </Typography>
              </Stack>
            );
          })}
        </Stack>
      </Collapse>
    </Box>
  );
}

// ----------------------------------------------------------------------

export function StatusPill({ status, wrap = false }: { status: TicketStatus; wrap?: boolean }) {
  const meta = TICKET_STATUS_META[status];
  return (
    <Stack
      direction="row"
      spacing={0.75}
      alignItems="center"
      sx={{ display: 'inline-flex', maxWidth: '100%' }}
    >
      <Box
        sx={{
          width: 10,
          height: 10,
          borderRadius: '50%',
          bgcolor: meta.dotColor,
          boxShadow: `0 0 0 3px ${meta.bgColor}`,
          flexShrink: 0,
        }}
      />
      <Box
        sx={{
          px: 1.25,
          py: 0.35,
          borderRadius: 99,
          bgcolor: meta.bgColor,
          color: meta.textColor,
          fontSize: 12,
          fontWeight: 700,
          lineHeight: 1.3,
          whiteSpace: wrap ? 'normal' : 'nowrap',
          minWidth: 0,
        }}
      >
        {meta.label}
      </Box>
    </Stack>
  );
}
