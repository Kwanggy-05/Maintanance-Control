'use client';

import type { ReactNode } from 'react';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import { CheckIcon } from './icons';
import { SERVICE_FONT, SERVICE_COLORS } from './theme';

// ----------------------------------------------------------------------

const FEATURES = [
  'ผู้แจ้งซ่อมใช้งานได้ทันทีโดยไม่ต้องสมัคร',
  'ช่างรับงานและอัปเดตสถานะ Real-time',
  'ติดตาม SLA และหลักฐานการปิดงาน',
];

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        width: '100%',
        fontFamily: SERVICE_FONT,
        color: SERVICE_COLORS.textPrimary,
        background: `linear-gradient(135deg, ${SERVICE_COLORS.greenDarkest} 0%, ${SERVICE_COLORS.greenDarkest} 52%, ${SERVICE_COLORS.yellow} 52%, ${SERVICE_COLORS.yellow} 100%)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: { xs: 2, sm: 3, xl: 0 },
        py: { xs: 3, md: '48px' },
        boxSizing: 'border-box',
        '& *, & *::before, & *::after': { boxSizing: 'border-box' },
        '& input, & select, & button': { fontFamily: 'inherit' },
      }}
    >
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Left branding panel */}
        <Box
          sx={{
            display: { xs: 'none', xl: 'flex' },
            position: 'absolute',
            left: 'clamp(24px, calc(80.7vw - 1180px), 370px)',
            top: '50%',
            transform: 'translateY(-50%)',
            flexDirection: 'column',
            alignItems: 'flex-start',
            maxWidth: 590,
            pr: 3,
          }}
        >
          <Box
            component="img"
            src="/logo/global-logo.png"
            alt="Global House"
            sx={{
              width: 186,
              height: 'auto',
              display: 'block',
              border: '4px solid #ffffff',
              borderRadius: '14px',
            }}
          />

          <Typography
            sx={{
              color: SERVICE_COLORS.yellow,
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.18em',
              lineHeight: 1.4,
              mt: '44px',
            }}
          >
            MAINTENANCE CONTROL
          </Typography>

          <Typography
            component="h1"
            sx={{
              color: '#ffffff',
              fontSize: 'clamp(30px, 2.45vw, 46px)',
              fontWeight: 700,
              lineHeight: 1.38,
              letterSpacing: '-0.01em',
              mt: '10px',
              whiteSpace: 'nowrap',
            }}
          >
            ระบบแจ้งซ่อมและติดตามงาน
          </Typography>

          <Typography
            sx={{
              color: '#cfe0d6',
              fontSize: 'clamp(16px, 1.05vw, 20px)',
              mt: '14px',
              lineHeight: 1.5,
            }}
          >
            Repair Notification &amp; Work Tracking System
          </Typography>

          <Box
            component="ul"
            sx={{
              mt: '22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {FEATURES.map((item) => (
              <Box
                component="li"
                key={item}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  color: '#ffffff',
                  fontSize: 16.5,
                  lineHeight: 1.5,
                }}
              >
                <CheckIcon size={18} color={SERVICE_COLORS.yellow} />
                {item}
              </Box>
            ))}
          </Box>
        </Box>

        {/* Auth card */}
        <Box
          sx={{
            width: '100%',
            maxWidth: 666,
            bgcolor: '#ffffff',
            borderRadius: '26px',
            boxShadow: '0 24px 70px rgba(0, 0, 0, 0.22)',
            px: { xs: '22px', sm: '42px' },
            py: { xs: '30px', sm: '56px' },
            ml: 'auto',
            mr: { xs: 'auto', xl: '11%' },
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}
