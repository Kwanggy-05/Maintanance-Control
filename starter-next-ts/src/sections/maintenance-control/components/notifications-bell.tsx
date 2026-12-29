'use client';

import type { NotificationItem } from '../types';
import type { McToastMessage } from '../toast-message';

import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Badge from '@mui/material/Badge';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Popover from '@mui/material/Popover';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';

import { Iconify } from 'src/components/iconify';

import { McToast } from './mc-toast';
import { MC_COLORS } from '../theme';
import { toastError } from '../toast-message';
import { notificationHref } from '../notifications-utils';
import { getMyNotifications, markNotificationRead, markAllNotificationsRead } from '../api-client';

// ----------------------------------------------------------------------

const READ_FAILED = 'ทำเครื่องหมายว่าอ่านแล้วไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่';

export function NotificationsBell() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);
  const [toast, setToast] = useState<McToastMessage | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const items = await getMyNotifications();
      setNotifications(items);
    } catch {
      // Keep previous list on transient errors.
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleOpenNotifications = (event: React.MouseEvent<HTMLElement>) => {
    setNotifAnchor(event.currentTarget);
    loadNotifications();
  };

  const handleReadAll = async () => {
    try {
      const res = await markAllNotificationsRead();
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      } else {
        setToast(toastError(res.error));
      }
    } catch {
      setToast(toastError(READ_FAILED));
    }
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.read) {
      try {
        const res = await markNotificationRead(item.id);
        if (res.ok) {
          setNotifications((prev) =>
            prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
          );
        }
      } catch {
        // It stays unread, which is no reason to keep the user from opening it.
        setToast(toastError(READ_FAILED));
      }
    }

    const href = notificationHref(item);
    if (!href) return;

    setNotifAnchor(null);
    router.push(href);
  };

  return (
    <>
      <IconButton onClick={handleOpenNotifications} aria-label="การแจ้งเตือน">
        <Badge color="error" badgeContent={unreadCount} invisible={unreadCount === 0} overlap="circular">
          <Iconify icon="solar:bell-bing-bold-duotone" width={24} />
        </Badge>
      </IconButton>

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
            notifications.map((n) => {
              const canClick = !n.read || Boolean(notificationHref(n));
              return (
                <Box
                  key={n.id}
                  onClick={() => handleNotificationClick(n)}
                  sx={{
                    px: 2,
                    py: 1.5,
                    cursor: canClick ? 'pointer' : 'default',
                    bgcolor: n.read ? '#ffffff' : MC_COLORS.surfaceTint,
                    borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                    '&:hover': { bgcolor: MC_COLORS.surfaceSoft },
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
              );
            })
          )}
        </Stack>
      </Popover>

      <McToast message={toast} onClose={() => setToast(null)} />
    </>
  );
}
