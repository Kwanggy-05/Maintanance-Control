'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { AuthShell } from './auth-shell';
import { CheckIcon, ArrowLeftIcon, ChevronDownIcon } from './icons';
import {
  SERVICE_COLORS,
  serviceInputSx,
  serviceFieldLabelSx,
  servicePrimaryButtonSx,
} from './theme';

// ----------------------------------------------------------------------

const PASSWORD_RULES = [
  'ภาษาอังกฤษตัวพิมพ์ใหญ่ A–Z',
  'ภาษาอังกฤษตัวพิมพ์เล็ก a–z',
  'ตัวเลข 0–9',
  'อักขระพิเศษ เช่น ! @ # $ %',
];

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

function SignUpField({
  label,
  placeholder,
  defaultValue,
}: {
  label: string;
  placeholder?: string;
  defaultValue?: string;
}) {
  const id = `signup-${label.replace(/[^a-zA-Z0-9]/g, '-')}`;

  return (
    <Box>
      <Box component="label" htmlFor={id} sx={serviceFieldLabelSx}>
        {label}
      </Box>
      <Box
        id={id}
        component="input"
        type="text"
        placeholder={placeholder}
        defaultValue={defaultValue}
        sx={serviceInputSx}
      />
    </Box>
  );
}

// ----------------------------------------------------------------------

export function SignUpView() {
  const [showPassword, setShowPassword] = useState(false);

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
          sx={{ ...authTabBaseSx, color: '#70857a' }}
        >
          เข้าสู่ระบบ
        </Box>
        <Box
          component={RouterLink}
          href={paths.maintenanceService.signUp}
          sx={{
            ...authTabBaseSx,
            bgcolor: '#ffffff',
            color: '#163a28',
            boxShadow: '0 2px 8px rgba(15, 60, 35, 0.10)',
          }}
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
        สร้างบัญชีช่างผู้ซ่อม
      </Typography>
      <Typography sx={{ fontSize: 12.5, color: '#758a7f', mt: '4px', mb: '32px' }}>
        บัญชีใหม่ต้องรอ Admin อนุมัติสิทธิ์
      </Typography>

      <Box
        component="form"
        onSubmit={(event) => event.preventDefault()}
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          columnGap: '20px',
          rowGap: '32px',
        }}
      >
        <SignUpField label="ชื่อ" />
        <SignUpField label="นามสกุล" />
        <SignUpField label="ชื่อเล่น" />
        <SignUpField label="แผนก" placeholder="เช่น แผนกเทคนิค" />

        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', height: '20px' }}>
            <Box component="span" sx={{ ...serviceFieldLabelSx, mb: 0 }}>
              ส่วนงาน
            </Box>
            <Box sx={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
              <Box
                component="select"
                defaultValue="ส่วนงานซ่อมบำรุงเทคนิค"
                aria-label="ส่วนงาน"
                sx={{
                  appearance: 'none',
                  border: 0,
                  bgcolor: 'transparent',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  fontWeight: 700,
                  color: SERVICE_COLORS.greenLabel,
                  outline: 'none',
                  cursor: 'pointer',
                  pr: '19px',
                  pl: 0,
                  py: 0,
                  lineHeight: 1.4,
                }}
              >
                <option>ส่วนงานซ่อมบำรุงเทคนิค</option>
                <option>ส่วนงาน Support ASRS</option>
              </Box>
              <Box
                sx={{
                  position: 'absolute',
                  right: 0,
                  display: 'flex',
                  pointerEvents: 'none',
                  color: SERVICE_COLORS.greenLabel,
                }}
              >
                <ChevronDownIcon size={14} />
              </Box>
            </Box>
          </Box>
        </Box>

        <SignUpField label="ตำแหน่ง" placeholder="เช่น Technician" />

        <Box sx={{ gridColumn: { sm: '1 / 2' } }}>
          <SignUpField
            label="เบอร์โทร"
            placeholder="0812345678, 081-234-5678 หรือ 1234"
          />
        </Box>

        <Box sx={{ gridColumn: { sm: '1 / -1' } }}>
          <SignUpField label="รหัสพนักงาน / ชื่อผู้ใช้" defaultValue="0169050502" />
        </Box>

        <Box sx={{ gridColumn: { sm: '1 / -1' } }}>
          <Box component="label" htmlFor="signup-password" sx={serviceFieldLabelSx}>
            รหัสผ่าน
          </Box>
          <Box sx={{ position: 'relative' }}>
            <Box
              id="signup-password"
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
          sx={{
            gridColumn: { sm: '1 / -1' },
            px: '14px',
            py: '12px',
            borderRadius: '12px',
            bgcolor: '#eff8f3',
            border: '1px solid #e4f0e9',
          }}
        >
          <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: '#17402b', mb: '6px' }}>
            รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              columnGap: '16px',
              rowGap: '3px',
            }}
          >
            {PASSWORD_RULES.map((rule) => (
              <Box
                key={rule}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: 10.5,
                  color: '#4f6b5d',
                  lineHeight: 1.5,
                }}
              >
                <CheckIcon size={11} color="#3a7d5d" />
                {rule}
              </Box>
            ))}
          </Box>
        </Box>

        <Box sx={{ gridColumn: { sm: '1 / -1' } }}>
          <Box component="button" type="submit" sx={servicePrimaryButtonSx}>
            สมัครบัญชีช่าง
          </Box>
        </Box>
      </Box>

      <Typography sx={{ textAlign: 'center', fontSize: 12, color: '#758a7f', mt: '16px' }}>
        ผู้แจ้งซ่อมทั่วไปไม่ต้องสมัครบัญชี
      </Typography>
    </AuthShell>
  );
}
