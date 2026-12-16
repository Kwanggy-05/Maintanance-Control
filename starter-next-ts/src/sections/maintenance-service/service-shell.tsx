'use client';

import type { ReactNode } from 'react';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { SERVICE_FONT, SERVICE_COLORS } from './theme';

// ----------------------------------------------------------------------

type ServiceTab = 'report' | 'tracking';

function ServiceHeader() {
  return (
    <Box
      component="header"
      sx={{
        minHeight: { xs: 68, md: 82 },
        bgcolor: SERVICE_COLORS.headerBg,
        borderBottom: `4px solid ${SERVICE_COLORS.yellow}`,
        px: { xs: 2, md: 4 },
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, md: 2.25 } }}>
        <Box
          component="img"
          src="/logo/global-logo.png"
          alt="Global House"
          sx={{ width: { xs: 96, md: 110 }, height: 'auto', display: 'block', flexShrink: 0 }}
        />

        <Box sx={{ width: '1px', height: 44, bgcolor: 'rgba(255,255,255,0.36)', flexShrink: 0 }} />

        <Box>
          <Typography
            sx={{
              color: '#ffffff',
              fontSize: { xs: 9.5, md: 11 },
              fontWeight: 700,
              letterSpacing: '0.09em',
              lineHeight: 1.25,
            }}
          >
            MAINTENANCE SERVICE
          </Typography>
          <Typography
            sx={{
              color: '#ffffff',
              fontSize: { xs: 14, md: 19 },
              fontWeight: 700,
              lineHeight: 1.35,
              mt: '2px',
              whiteSpace: 'nowrap',
            }}
          >
            ระบบแจ้งซ่อมและติดตามงาน
          </Typography>
        </Box>
      </Box>

      <Box
        component={RouterLink}
        href={paths.maintenanceService.signIn}
        sx={{
          minWidth: { xs: 96, md: 143 },
          height: { xs: 40, md: 46 },
          px: { xs: 1.5, md: 2 },
          borderRadius: '11px',
          border: '1px solid rgba(255,255,255,0.62)',
          color: '#ffffff',
          fontSize: { xs: 12, md: 13 },
          fontWeight: 700,
          textDecoration: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          whiteSpace: 'nowrap',
          flexShrink: 0,
          transition: 'background-color 0.15s',
          '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' },
        }}
      >
        เข้าสู่ระบบช่าง
      </Box>
    </Box>
  );
}

function ServiceTabs({ active }: { active: ServiceTab }) {
  const tabs = [
    {
      key: 'report' as const,
      label: 'แจ้งซ่อมใหม่',
      href: paths.maintenanceService.root,
    },
    {
      key: 'tracking' as const,
      label: 'ติดตามสถานะ',
      href: paths.maintenanceService.tracking,
      badge: 49,
    },
  ];

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'center',
        gap: '10px',
        mb: { xs: 2.5, md: '22px' },
      }}
    >
      {tabs.map((tab) => {
        const selected = tab.key === active;

        return (
          <Box
            key={tab.key}
            component={RouterLink}
            href={tab.href}
            sx={{
              position: 'relative',
              minWidth: { xs: 0, sm: 270 },
              flex: { xs: 1, sm: '0 0 auto' },
              height: { xs: 50, md: 58 },
              px: 2,
              borderRadius: '14px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1.25,
              textDecoration: 'none',
              fontSize: { xs: 14, md: 16 },
              fontWeight: 700,
              transition: 'background-color 0.15s, box-shadow 0.15s',
              ...(selected
                ? {
                    bgcolor: SERVICE_COLORS.greenDark,
                    color: '#ffffff',
                    boxShadow: '0 4px 12px rgba(10, 61, 31, 0.16)',
                    '&::after': {
                      content: '""',
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: 0,
                      height: '5px',
                      bgcolor: SERVICE_COLORS.yellow,
                    },
                  }
                : {
                    bgcolor: '#ffffff',
                    color: '#45564d',
                    border: `1px solid ${SERVICE_COLORS.cardBorder}`,
                    boxShadow: '0 2px 7px rgba(13, 48, 28, 0.04)',
                    '&:hover': { bgcolor: '#fbfdfb' },
                  }),
            }}
          >
            {tab.label}
            {tab.badge ? (
              <Box
                component="span"
                sx={{
                  width: 25,
                  height: 25,
                  borderRadius: '50%',
                  bgcolor: '#1b6b53',
                  color: '#ffffff',
                  fontSize: 11,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mt: '2px',
                }}
              >
                {tab.badge}
              </Box>
            ) : null}
          </Box>
        );
      })}
    </Box>
  );
}

// ----------------------------------------------------------------------

type ServicePageProps = {
  activeTab: ServiceTab;
  children: ReactNode;
};

export function ServicePage({ activeTab, children }: ServicePageProps) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: SERVICE_COLORS.pageBg,
        color: SERVICE_COLORS.textPrimary,
        fontFamily: SERVICE_FONT,
        boxSizing: 'border-box',
        '& *, & *::before, & *::after': { boxSizing: 'border-box' },
        '& input, & textarea, & select, & button': { fontFamily: 'inherit' },
      }}
    >
      <ServiceHeader />

      <Box
        component="main"
        sx={{
          width: '100%',
          maxWidth: 990,
          mx: 'auto',
          px: { xs: 2, sm: 3, lg: 0 },
          pt: { xs: 3, md: '54px' },
          pb: 7,
        }}
      >
        <ServiceTabs active={activeTab} />
        {children}
      </Box>
    </Box>
  );
}
