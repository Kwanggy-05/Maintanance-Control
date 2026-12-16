'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Badge from '@mui/material/Badge';

import { Iconify } from 'src/components/iconify';

import { CURRENT_USER } from '../mock-data';
import { MC_COLORS, mcPrimaryBtnSx, mcOutlinedBtnSx } from '../theme';
import { NewTicketModal } from './new-ticket-modal';

// ----------------------------------------------------------------------

export function McBrandBadge({ compact = false }: { compact?: boolean }) {
  return (
    <Box
      component="img"
      src="/logo/global-logo.png"
      alt="Global House"
      sx={{
        width: compact ? 96 : 120,
        height: 'auto',
        display: 'block',
        borderRadius: '8px',
        flexShrink: 0,
        userSelect: 'none',
        boxShadow: '0 2px 6px rgba(6, 61, 34, 0.16)',
      }}
    />
  );
}

// ----------------------------------------------------------------------

type McPageShellProps = {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  hideHeader?: boolean;
  onNewTicketCreated?: (issue: string) => void;
};

export function McPageShell({
  title,
  subtitle = 'ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time',
  children,
  hideHeader = false,
  onNewTicketCreated,
}: McPageShellProps) {
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  return (
    <Box
      sx={{
        bgcolor: MC_COLORS.pageBg,
        minHeight: 'calc(100vh - 64px)',
        px: { xs: 2, md: 3.5 },
        py: { xs: 2, md: 3 },
      }}
    >
      {!hideHeader && (
        <Box sx={{ mb: 2.5 }}>
          <Stack
            direction={{ xs: 'column', lg: 'row' }}
            spacing={2}
            alignItems={{ xs: 'flex-start', lg: 'center' }}
            justifyContent="space-between"
          >
            <Box>
              <Box sx={{ mb: 1 }}>
                <McBrandBadge />
              </Box>
              <Typography
                variant="h4"
                sx={{
                  fontWeight: 800,
                  color: MC_COLORS.textPrimary,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.25,
                }}
              >
                {title}
              </Typography>
              {subtitle && (
                <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary, mt: 0.4 }}>
                  {subtitle}
                </Typography>
              )}
            </Box>

            <Stack
              direction="row"
              spacing={1.25}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <IconButton
                onClick={() => setToast('ไม่มีการแจ้งเตือนใหม่เพิ่มเติม')}
                sx={{
                  bgcolor: '#ffffff',
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                  borderRadius: '12px',
                  width: 42,
                  height: 42,
                }}
              >
                <Badge color="warning" variant="dot" overlap="circular">
                  <Iconify icon="solar:bell-bing-bold-duotone" width={20} sx={{ color: MC_COLORS.greenPrimary }} />
                </Badge>
              </IconButton>

              <Box
                sx={{
                  bgcolor: MC_COLORS.yellowSoft,
                  border: `1px solid ${MC_COLORS.yellowBorder}`,
                  color: MC_COLORS.yellowText,
                  px: 1.75,
                  py: 0.9,
                  borderRadius: '12px',
                  fontSize: 12.5,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                {CURRENT_USER.roleLabel}
              </Box>

              <Button
                variant="outlined"
                onClick={() => setToast('โหมด Mockup: จำลองการออกจากระบบ')}
                sx={{ ...mcOutlinedBtnSx, height: 42 }}
              >
                ออกจากระบบ
              </Button>

              <Button
                variant="contained"
                startIcon={<Iconify icon="mingcute:add-line" width={18} />}
                onClick={() => setNewModalOpen(true)}
                sx={{ ...mcPrimaryBtnSx, height: 42 }}
              >
                แจ้งซ่อมใหม่
              </Button>
            </Stack>
          </Stack>

          <Box
            sx={{
              height: 4,
              bgcolor: MC_COLORS.yellowPrimary,
              borderRadius: 99,
              mt: 2.25,
            }}
          />
        </Box>
      )}

      {children}

      <NewTicketModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onSubmit={(payload) => {
          setNewModalOpen(false);
          onNewTicketCreated?.(payload.issue);
          setToast(`ส่งใบแจ้งซ่อมจำลองเรียบร้อยแล้ว: ${payload.issue}`);
        }}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3000}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      />
    </Box>
  );
}
