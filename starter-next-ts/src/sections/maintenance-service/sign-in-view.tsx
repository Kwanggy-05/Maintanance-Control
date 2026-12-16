'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { ArrowLeftIcon } from './icons';
import { AuthShell } from './auth-shell';
import {
  SERVICE_COLORS,
  serviceInputSx,
  serviceFieldLabelSx,
  servicePrimaryButtonSx,
} from './theme';

// ----------------------------------------------------------------------

const authTabBaseSx = {
  height: 52,
  borderRadius: '9px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 15,
  fontWeight: 700,
  textDecoration: 'none',
  transition: 'background-color 0.15s, box-shadow 0.15s',
} as const;

export function SignInView() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);

  return (
    <AuthShell>
      <Box
        component={RouterLink}
        href={paths.maintenanceService.root}
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          color: SERVICE_COLORS.greenText,
          fontSize: 12.5,
          fontWeight: 700,
          textDecoration: 'none',
          mb: '32px',
          '&:hover': { textDecoration: 'underline' },
        }}
      >
        <ArrowLeftIcon size={14} />
        กลับไปหน้าแจ้งซ่อม
      </Box>

      {/* Tabs */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          bgcolor: '#eef4f0',
          p: '5px',
          borderRadius: '12px',
          mb: '38px',
        }}
      >
        <Box
          component={RouterLink}
          href={paths.maintenanceService.signIn}
          sx={{
            ...authTabBaseSx,
            bgcolor: '#ffffff',
            color: '#163a28',
            boxShadow: '0 2px 8px rgba(15, 60, 35, 0.10)',
          }}
        >
          เข้าสู่ระบบ
        </Box>
        <Box
          component={RouterLink}
          href={paths.maintenanceService.signUp}
          sx={{ ...authTabBaseSx, color: '#70857a' }}
        >
          สมัครบัญชีช่าง
        </Box>
      </Box>

      <Typography
        component="h1"
        sx={{
          fontSize: { xs: 22, sm: 24 },
          fontWeight: 600,
          color: '#172a1f',
          lineHeight: 1.35,
          letterSpacing: '-0.01em',
        }}
      >
        เข้าสู่ระบบช่าง / Admin
      </Typography>
      <Typography sx={{ fontSize: 12.5, color: '#758a7f', mt: '4px', mb: '32px' }}>
        ใช้รหัสพนักงานและรหัสผ่าน
      </Typography>

      <Box
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          router.push(paths.maintenanceService.control.overview);
        }}
      >
        <Box sx={{ mb: '18px' }}>
          <Box component="label" htmlFor="signin-username" sx={serviceFieldLabelSx}>
            รหัสพนักงาน / ชื่อผู้ใช้
          </Box>
          <Box
            id="signin-username"
            component="input"
            type="text"
            placeholder="เช่น 65001234"
            autoFocus
            sx={serviceInputSx}
          />
        </Box>

        <Box sx={{ mb: '16px' }}>
          <Box component="label" htmlFor="signin-password" sx={serviceFieldLabelSx}>
            รหัสผ่าน
          </Box>
          <Box sx={{ position: 'relative' }}>
            <Box
              id="signin-password"
              component="input"
              type={showPassword ? 'text' : 'password'}
              sx={{ ...serviceInputSx, pr: '60px' }}
            />
            <Box
              component="button"
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              sx={{
                position: 'absolute',
                right: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                border: 0,
                bgcolor: 'transparent',
                color: SERVICE_COLORS.greenText,
                fontSize: 11.5,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer',
                p: 0,
              }}
            >
              {showPassword ? 'ซ่อน' : 'แสดง'}
            </Box>
          </Box>
        </Box>

        <Box
          component="label"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            mb: '22px',
            cursor: 'pointer',
            width: 'fit-content',
          }}
        >
          <Box
            component="input"
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            sx={{
              width: 18,
              height: 18,
              m: 0,
              accentColor: '#2f7df6',
              cursor: 'pointer',
            }}
          />
          <Box
            component="span"
            sx={{ fontSize: 13, fontWeight: 600, color: SERVICE_COLORS.greenLabel }}
          >
            จำรหัสพนักงานในอุปกรณ์นี้
          </Box>
        </Box>

        <Box component="button" type="submit" sx={servicePrimaryButtonSx}>
          เข้าสู่ระบบ
        </Box>
      </Box>

      <Typography sx={{ textAlign: 'center', fontSize: 12, color: '#758a7f', mt: '16px' }}>
        ผู้แจ้งซ่อมทั่วไปไม่ต้องสมัครบัญชี
      </Typography>
    </AuthShell>
  );
}
