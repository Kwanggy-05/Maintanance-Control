'use client';

import type { NotificationItem } from '../server-data';

import { useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Badge from '@mui/material/Badge';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Popover from '@mui/material/Popover';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';

import { Iconify } from 'src/components/iconify';

import { NewTicketModal } from './new-ticket-modal';
import { MC_COLORS, mcPrimaryBtnSx, mcOutlinedBtnSx } from '../theme';
import { mcRoleLabel, useMcCurrentUser } from '../context/current-user-context';
import { getMyNotifications, markNotificationRead, markAllNotificationsRead } from '../actions';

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
};

export function McPageShell({
  title,
  subtitle = 'ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time',
  children,
  hideHeader = false,
}: McPageShellProps) {
  const user = useMcCurrentUser();
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const items = await getMyNotifications();
      setNotifications(items);
    } catch {
      // Keep previous list on transient errors.
    }
  }, []);

  useEffect(() => {
    if (!hideHeader) loadNotifications();
  }, [hideHeader, loadNotifications]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleOpenNotifications = (event: React.MouseEvent<HTMLElement>) => {
    setNotifAnchor(event.currentTarget);
    loadNotifications();
  };

  const handleReadNotification = async (item: NotificationItem) => {
    if (item.read) return;
    const res = await markNotificationRead(item.id);
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
    }
  };

  const handleReadAll = async () => {
    const res = await markAllNotificationsRead();
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  };

  const handleLogout = async () => {
    try {
      const res = await fetch('/api/auth/sign-out', { method: 'POST', credentials: 'same-origin' });
      if (!res.ok) throw new Error('ออกจากระบบไม่สำเร็จ');
      window.location.href = '/auth/jwt/sign-in';
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'ออกจากระบบไม่สำเร็จ');
    }
  };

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
                onClick={handleOpenNotifications}
                aria-label="การแจ้งเตือน"
                sx={{
                  bgcolor: '#ffffff',
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                  borderRadius: '12px',
                  width: 42,
                  height: 42,
                }}
              >
                <Badge color="error" badgeContent={unreadCount} invisible={unreadCount === 0} overlap="circular">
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
                {mcRoleLabel(user)}
              </Box>

              <Box
                sx={{
                  px: 1.25,
                  py: 0.9,
                  borderRadius: '12px',
                  bgcolor: '#ffffff',
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: MC_COLORS.textPrimary,
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.fullName ?? 'ไม่พบข้อมูลผู้ใช้'}
              </Box>

              <Button
                variant="outlined"
                onClick={handleLogout}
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

      <Popover
        open={Boolean(notifAnchor)}
        anchorEl={notifAnchor}
        onClose={() => setNotifAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 340, maxWidth: '92vw', borderRadius: '14px', mt: 1 } } }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
            การแจ้งเตือน
          </Typography>
          <Button size="small" onClick={handleReadAll} disabled={unreadCount === 0} sx={{ fontSize: 12 }}>
            อ่านทั้งหมด
          </Button>
        </Stack>
        <Divider />
        <Stack sx={{ maxHeight: 360, overflowY: 'auto' }}>
          {notifications.length === 0 ? (
            <Typography variant="body2" sx={{ p: 2, color: MC_COLORS.textSecondary }}>
              ไม่มีการแจ้งเตือน
            </Typography>
          ) : (
            notifications.map((n) => (
              <Box
                key={n.id}
                onClick={() => handleReadNotification(n)}
                sx={{
                  px: 2,
                  py: 1.5,
                  cursor: n.read ? 'default' : 'pointer',
                  bgcolor: n.read ? '#ffffff' : '#f3faf5',
                  borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                  '&:hover': { bgcolor: '#f7faf8' },
                }}
              >
                <Stack direction="row" justifyContent="space-between" spacing={1}>
                  <Typography variant="caption" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
                    {n.title}
                  </Typography>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, whiteSpace: 'nowrap' }}>
                    {n.createdAt}
                  </Typography>
                </Stack>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, display: 'block', mt: 0.25 }}>
                  {n.message}
                </Typography>
              </Box>
            ))
          )}
        </Stack>
      </Popover>

      <NewTicketModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onCreated={(ticketNo) => {
          setToast(`ส่งใบแจ้งซ่อม ${ticketNo} เรียบร้อยแล้ว`);
          loadNotifications();
          setTimeout(() => window.location.reload(), 1000);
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
