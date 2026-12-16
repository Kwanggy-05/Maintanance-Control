'use client';

import type { ReactNode, ComponentType } from 'react';

import { useState } from 'react';
import { usePathname } from 'next/navigation';

import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS } from 'src/sections/maintenance-control/theme';
import { CURRENT_USER } from 'src/sections/maintenance-control/mock-data';
import { NewTicketModal } from 'src/sections/maintenance-control/components/new-ticket-modal';

import { SERVICE_FONT, SERVICE_COLORS } from './theme';
import {
  SidebarTvIcon,
  SidebarAddIcon,
  SidebarGridIcon,
  SidebarPawnIcon,
  SidebarSwapIcon,
  SidebarCheckIcon,
  SidebarBackupIcon,
  SidebarReportIcon,
  SidebarWrenchIcon,
  SidebarDiamondIcon,
  SidebarHistoryIcon,
  SidebarMaterialIcon,
  SidebarSettingsIcon,
  SidebarTrackingIcon,
} from './icons';

// ----------------------------------------------------------------------

const SIDEBAR_WIDTH = 306;
const SIDEBAR_BG = '#0a3d1f';
const SIDEBAR_ACTIVE_BG = '#36531d';
const HELP_CARD_BG = '#204e33';

const normalizePath = (value: string | null) =>
  value && value.length > 1 ? value.replace(/\/+$/, '') : value;

type ControlNavItem = {
  key: string;
  label: string;
  href: string;
  icon: ComponentType<{ size?: number; color?: string }>;
  badge?: number;
  highlight?: boolean;
};

type ControlNavGroup = {
  label: string;
  items: ControlNavItem[];
};

const CONTROL_GROUPS: ControlNavGroup[] = [
  {
    label: 'ผู้แจ้งซ่อม',
    items: [
      {
        key: 'tracking',
        label: 'ติดตามใบแจ้งซ่อม',
        href: paths.maintenanceService.control.root,
        icon: SidebarTrackingIcon,
      },
    ],
  },
  {
    label: 'ช่างซ่อม',
    items: [
      {
        key: 'accept',
        label: 'รับงานซ่อม',
        href: paths.maintenanceService.control.accept,
        icon: SidebarWrenchIcon,
        badge: 20,
      },
    ],
  },
  {
    label: 'ติดตามและรายงาน',
    items: [
      {
        key: 'overview',
        label: 'ภาพรวมงานซ่อม',
        href: paths.maintenanceService.control.overview,
        icon: SidebarGridIcon,
      },
      {
        key: 'closed',
        label: 'ปิดงานแล้ว',
        href: paths.maintenanceService.control.closed,
        icon: SidebarCheckIcon,
      },
      {
        key: 'realtimeReport',
        label: 'รายงาน Real-time',
        href: paths.maintenanceService.control.realtimeReport,
        icon: SidebarReportIcon,
      },
      {
        key: 'history',
        label: 'ประวัติการซ่อม',
        href: paths.maintenanceService.control.history,
        icon: SidebarHistoryIcon,
      },
      {
        key: 'tvRealtime',
        label: 'TV Real-time',
        href: paths.maintenanceService.control.tvRealtime,
        icon: SidebarTvIcon,
      },
      {
        key: 'materialRequest',
        label: 'Material Request',
        href: paths.maintenanceService.control.materialRequest,
        icon: SidebarMaterialIcon,
      },
      {
        key: 'intelligence',
        label: 'Maintenance Intelligence',
        href: paths.maintenanceService.control.intelligence,
        icon: SidebarWrenchIcon,
      },
    ],
  },
  {
    label: 'เบิกจ่ายสาขา',
    items: [
      {
        key: 'branchIssue',
        label: 'เบิกอะไหล่จ่ายสาขา',
        href: paths.maintenanceService.control.branchIssue,
        icon: SidebarSwapIcon,
        highlight: true,
      },
    ],
  },
  {
    label: 'ข้อมูลและระบบ',
    items: [
      {
        key: 'spareParts',
        label: 'คลังอะไหล่',
        href: paths.maintenanceService.control.spareParts,
        icon: SidebarDiamondIcon,
      },
      {
        key: 'members',
        label: 'บัญชีสมาชิก',
        href: paths.maintenanceService.control.members,
        icon: SidebarPawnIcon,
      },
      {
        key: 'settings',
        label: 'ตั้งค่าระบบ',
        href: paths.maintenanceService.control.settings,
        icon: SidebarSettingsIcon,
      },
      {
        key: 'backup',
        label: 'สำรองข้อมูล',
        href: paths.maintenanceService.control.backup,
        icon: SidebarBackupIcon,
      },
    ],
  },
];

// ----------------------------------------------------------------------

function SidebarContent({
  pathname,
  onNewTicket,
  onNavigate,
}: {
  pathname: string | null;
  onNewTicket: () => void;
  onNavigate?: () => void;
}) {
  const currentPath = normalizePath(pathname);

  const renderItem = (item: ControlNavItem) => {
    const active = currentPath === normalizePath(item.href);
    const Icon = item.icon;

    return (
      <Box
        key={item.key}
        component={RouterLink}
        href={item.href}
        onClick={onNavigate}
        sx={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          minHeight: item.highlight ? 62 : 42,
          px: item.highlight ? '14px' : '12px',
          py: item.highlight ? '10px' : '7px',
          mb: '3px',
          borderRadius: '11px',
          textDecoration: 'none',
          fontSize: 14,
          fontWeight: active ? 700 : 600,
          lineHeight: 1.35,
          transition: 'background-color 0.15s, color 0.15s',
          ...(item.highlight
            ? {
                bgcolor: SERVICE_COLORS.yellowSoft,
                color: '#443600',
                border: active ? `2px solid ${MC_COLORS.yellowPrimary}` : '1px solid #f3d58a',
                '&:hover': { bgcolor: '#fff0c2' },
              }
            : {
                bgcolor: active ? SIDEBAR_ACTIVE_BG : 'transparent',
                color: active ? '#ffffff' : 'rgba(255,255,255,0.9)',
                '&::before': active
                  ? {
                      content: '""',
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: '4px',
                      bgcolor: MC_COLORS.yellowPrimary,
                      borderRadius: '11px 0 0 11px',
                    }
                  : undefined,
                '&:hover': { bgcolor: active ? SIDEBAR_ACTIVE_BG : 'rgba(255,255,255,0.08)' },
              }),
        }}
      >
        <Icon
          size={17}
          color={
            item.highlight
              ? '#5d4a12'
              : active
                ? '#ffffff'
                : 'rgba(255,255,255,0.85)'
          }
        />
        <Box component="span" sx={{ flex: 1 }}>
          {item.label}
        </Box>
        {item.badge ? (
          <Box
            component="span"
            sx={{
              minWidth: 24,
              height: 24,
              px: '6px',
              borderRadius: '50%',
              bgcolor: MC_COLORS.yellowPrimary,
              color: '#2c2200',
              fontSize: 11,
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {item.badge}
          </Box>
        ) : null}
      </Box>
    );
  };

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: SIDEBAR_BG,
        color: '#ffffff',
      }}
    >
      <Box sx={{ px: 2.5, pt: 2.75, pb: 1.25, flexShrink: 0 }}>
        <Box
          component="img"
          src="/logo/global-logo.png"
          alt="Global House"
          sx={{ width: 112, height: 'auto', display: 'block' }}
        />
      </Box>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          px: 1.5,
          pb: 1,
          '&::-webkit-scrollbar': { width: 8 },
          '&::-webkit-scrollbar-track': { bgcolor: '#c3c8ce', borderRadius: 99 },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#8c949c', borderRadius: 99 },
        }}
      >
        {CONTROL_GROUPS.map((group, index) => (
          <Box
            key={group.label}
            sx={{
              pt: index === 0 ? 0 : 1.25,
              '&:first-of-type > .group-label': { pt: 0 },
            }}
          >
            <Typography
              className="group-label"
              sx={{
                px: '12px',
                pt: index === 0 ? 0 : 0.75,
                pb: '6px',
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.03em',
                color: 'rgba(255,255,255,0.72)',
              }}
            >
              {group.label}
            </Typography>

            {index === 0 ? (
              <Box
                component="button"
                type="button"
                onClick={() => {
                  onNavigate?.();
                  onNewTicket();
                }}
                sx={{
                  width: '100%',
                  height: 50,
                  mb: '8px',
                  px: '14px',
                  border: 0,
                  borderRadius: '12px',
                  bgcolor: MC_COLORS.yellowPrimary,
                  color: '#1b1600',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontFamily: 'inherit',
                  fontSize: 15.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'background-color 0.15s',
                  '&:hover': { bgcolor: MC_COLORS.yellowHover },
                }}
              >
                <SidebarAddIcon size={16} color="#1b1600" />
                แจ้งซ่อมใหม่
              </Box>
            ) : null}

            {group.items.map(renderItem)}
          </Box>
        ))}
      </Box>

      <Box sx={{ flexShrink: 0, px: 1.5, pt: 1, pb: 1.75 }}>
        <Box
          sx={{
            bgcolor: HELP_CARD_BG,
            borderRadius: '12px',
            px: '14px',
            py: '11px',
            mb: 1.5,
          }}
        >
          <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: '#ffffff', lineHeight: 1.45 }}>
            ศูนย์ช่วยเหลือ
          </Typography>
          <Typography
            sx={{
              fontSize: 11,
              color: 'rgba(255,255,255,0.9)',
              lineHeight: 1.55,
              mt: '2px',
            }}
          >
            พบปัญหาการใช้งาน
            <br />
            ติดต่อ Admin ระบบ
          </Typography>
        </Box>

        <Box sx={{ borderTop: '1px solid rgba(255,255,255,0.14)', pt: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: '50%',
                bgcolor: MC_COLORS.yellowPrimary,
                color: '#2c2200',
                fontSize: 15,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {CURRENT_USER.nickname.charAt(0)}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                sx={{
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: '#ffffff',
                  lineHeight: 1.4,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {CURRENT_USER.name} ({CURRENT_USER.nickname})
              </Typography>
              <Typography
                sx={{
                  fontSize: 10.5,
                  color: 'rgba(255,255,255,0.72)',
                  lineHeight: 1.45,
                  mt: '2px',
                }}
              >
                {CURRENT_USER.employeeCode} · {CURRENT_USER.roleLabel}
              </Typography>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

// ----------------------------------------------------------------------

export function ControlShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [newTicketOpen, setNewTicketOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const isTvRealtime = pathname?.startsWith(paths.maintenanceService.control.tvRealtime) ?? false;

  if (isTvRealtime) {
    return <>{children}</>;
  }

  const closeMobile = () => setMobileOpen(false);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: MC_COLORS.pageBg,
        color: MC_COLORS.textPrimary,
        fontFamily: SERVICE_FONT,
        boxSizing: 'border-box',
        '& *, & *::before, & *::after': { boxSizing: 'border-box' },
        '& input, & textarea, & select, & button': { fontFamily: 'inherit' },
      }}
    >
      <Box
        component="aside"
        sx={{
          display: { xs: 'none', md: 'flex' },
          position: 'fixed',
          top: 0,
          left: 0,
          bottom: 0,
          width: SIDEBAR_WIDTH,
          zIndex: 1200,
          borderRight: '1px solid rgba(0,0,0,0.08)',
        }}
      >
        <Box sx={{ width: '100%', height: '100%' }}>
          <SidebarContent pathname={pathname} onNewTicket={() => setNewTicketOpen(true)} />
        </Box>
      </Box>

      <Drawer
        open={mobileOpen}
        onClose={closeMobile}
        PaperProps={{
          sx: {
            width: SIDEBAR_WIDTH,
            maxWidth: '86vw',
            bgcolor: SIDEBAR_BG,
            border: 0,
          },
        }}
      >
        <SidebarContent
          pathname={pathname}
          onNewTicket={() => setNewTicketOpen(true)}
          onNavigate={closeMobile}
        />
      </Drawer>

      <Box
        sx={{
          display: { xs: 'flex', md: 'none' },
          position: 'sticky',
          top: 0,
          zIndex: 1100,
          height: 56,
          px: 2,
          alignItems: 'center',
          gap: 1.5,
          bgcolor: SERVICE_COLORS.headerBg,
          borderBottom: `3px solid ${MC_COLORS.yellowPrimary}`,
        }}
      >
        <Box
          component="button"
          type="button"
          aria-label="เปิดเมนู Maintenance Service"
          onClick={() => setMobileOpen(true)}
          sx={{
            width: 36,
            height: 36,
            border: '1px solid rgba(255,255,255,0.35)',
            borderRadius: '9px',
            bgcolor: 'transparent',
            color: '#ffffff',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <Iconify icon="carbon:menu" width={20} />
        </Box>
        <Box
          component="img"
          src="/logo/global-logo.png"
          alt="Global House"
          sx={{ width: 88, height: 'auto', display: 'block' }}
        />
      </Box>

      <Box
        component="main"
        sx={{
          ml: { md: `${SIDEBAR_WIDTH}px` },
          minHeight: '100vh',
          minWidth: 0,
        }}
      >
        {children}
      </Box>

      <NewTicketModal
        open={newTicketOpen}
        onClose={() => setNewTicketOpen(false)}
        onSubmit={(payload) => {
          setNewTicketOpen(false);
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
