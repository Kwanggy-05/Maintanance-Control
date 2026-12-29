'use client';

import type { IconifyProps } from 'src/components/iconify';
import type { McToastTone, McToastMessage } from '../toast-message';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Snackbar from '@mui/material/Snackbar';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { mcCardSx, MC_COLORS } from '../theme';

// ----------------------------------------------------------------------

const TOAST_DURATION_MS = 4000;

const TONE_META: Record<
  McToastTone,
  { icon: IconifyProps['icon']; badgeColor: string; iconColor: string; borderColor: string }
> = {
  success: {
    icon: 'solar:check-circle-bold',
    badgeColor: MC_COLORS.greenPrimary,
    iconColor: '#ffffff',
    borderColor: MC_COLORS.greenBorder,
  },
  warning: {
    icon: 'solar:danger-triangle-bold',
    badgeColor: MC_COLORS.yellowPrimary,
    iconColor: MC_COLORS.onYellow,
    borderColor: MC_COLORS.yellowBorder,
  },
  error: {
    icon: 'solar:danger-bold',
    badgeColor: MC_COLORS.danger,
    iconColor: '#ffffff',
    borderColor: MC_COLORS.overdueBorder,
  },
};

type McToastProps = {
  message: McToastMessage | null;
  onClose: () => void;
};

/** The one toast used on every page: top right, below the header. */
export function McToast({ message, onClose }: McToastProps) {
  // Keeps the last message on screen while the toast animates out.
  const [shown, setShown] = useState({ message, count: 0 });
  if (message && message !== shown.message) setShown({ message, count: shown.count + 1 });

  const tone = shown.message && typeof shown.message === 'object' ? shown.message.tone : 'success';
  const text = typeof shown.message === 'string' ? shown.message : shown.message?.text;
  const meta = TONE_META[tone];

  return (
    <Snackbar
      // A new message gets a full countdown instead of what is left of the previous one.
      key={shown.count}
      open={Boolean(message)}
      autoHideDuration={TOAST_DURATION_MS}
      // Leaving the toast or coming back to the window restarts the full countdown (MUI halves it).
      resumeHideDuration={TOAST_DURATION_MS}
      onClose={(_event, reason) => {
        // Clicking elsewhere must not hide the message before it has been read.
        if (reason !== 'clickaway') onClose();
      }}
      anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      sx={(theme) => ({
        top: 'calc(var(--layout-header-mobile-height, 64px) + 8px)',
        [theme.breakpoints.up('sm')]: {
          top: 'calc(var(--layout-header-desktop-height, 72px) + 8px)',
        },
      })}
    >
      <Box
        role={tone === 'success' ? 'status' : 'alert'}
        sx={{
          ...mcCardSx,
          p: 1.25,
          gap: 1.5,
          display: 'flex',
          alignItems: 'center',
          width: { xs: 1, sm: 'auto' },
          minWidth: { sm: 320 },
          maxWidth: { sm: 420 },
          borderColor: meta.borderColor,
          boxShadow: '0 12px 32px rgba(10, 48, 28, 0.16)',
        }}
      >
        <Box
          sx={{
            width: 36,
            height: 36,
            flexShrink: 0,
            display: 'flex',
            borderRadius: '10px',
            alignItems: 'center',
            justifyContent: 'center',
            color: meta.iconColor,
            bgcolor: meta.badgeColor,
          }}
        >
          <Iconify icon={meta.icon} width={20} />
        </Box>
        <Typography
          variant="body2"
          sx={{
            flex: 1,
            minWidth: 0,
            fontWeight: 600,
            overflowWrap: 'anywhere',
            color: MC_COLORS.textPrimary,
          }}
        >
          {text}
        </Typography>
        <IconButton
          size="small"
          aria-label="ปิดการแจ้งเตือน"
          onClick={onClose}
          sx={{ flexShrink: 0, color: MC_COLORS.textSecondary }}
        >
          <Iconify icon="mingcute:close-line" width={18} />
        </IconButton>
      </Box>
    </Snackbar>
  );
}
