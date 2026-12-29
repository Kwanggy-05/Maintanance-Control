'use client';


import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';

import { type TicketStatus, TICKET_STATUS_META } from '../theme';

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
