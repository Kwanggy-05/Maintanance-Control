'use client';

import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import { ServicePage } from './service-shell';
import { ClockIcon, ImageIcon, CameraIcon } from './icons';
import {
  SERVICE_COLORS,
  serviceInputSx,
  serviceFieldLabelSx,
} from './theme';

// ----------------------------------------------------------------------

const CATEGORIES = [
  'ไฟฟ้า',
  'เครื่องจักร / ASRS',
  'แอร์ / สาธารณูปโภค',
  'IT / เครือข่าย',
  'อาคาร / ทั่วไป',
  'PM ASRS',
];

const URGENCIES = ['ปกติ', 'ด่วน', 'ด่วนมาก · หยุดผลิต'];

const SECTION_SX = {
  border: `1px solid ${SERVICE_COLORS.divider}`,
  borderRadius: '16px',
  bgcolor: '#ffffff',
  p: { xs: '18px 16px', md: '20px 22px' },
  mb: '18px',
} as const;

const CHIP_SX = (selected: boolean) => ({
  height: 48,
  px: '18px',
  borderRadius: '99px',
  border: selected
    ? `2px solid ${SERVICE_COLORS.yellow}`
    : `1px solid ${SERVICE_COLORS.chipBorder}`,
  bgcolor: selected ? SERVICE_COLORS.selectedBg : SERVICE_COLORS.chipBg,
  color: '#ffffff',
  fontSize: 15,
  fontWeight: 700,
  lineHeight: 1,
  fontFamily: 'inherit',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  whiteSpace: 'nowrap',
  transition: 'border-color 0.15s, background-color 0.15s',
  ...(selected ? {} : { color: SERVICE_COLORS.greenLabel }),
});

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

function TextField({ label, value, onChange, placeholder }: TextFieldProps) {
  return (
    <Box>
      <Box component="label" sx={serviceFieldLabelSx}>
        {label}
      </Box>
      <Box
        component="input"
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        sx={serviceInputSx}
      />
    </Box>
  );
}

// ----------------------------------------------------------------------

export function ReportView() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [urgency, setUrgency] = useState('ปกติ');
  const [detail, setDetail] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);

  const missingFields = useMemo(() => {
    const missing: string[] = [];

    if (!firstName.trim()) missing.push('ชื่อ');
    if (!lastName.trim()) missing.push('นามสกุล');
    if (!department.trim()) missing.push('แผนก');
    if (!phone.trim()) missing.push('เบอร์โทร');
    if (!category) missing.push('ประเภทงาน');
    if (!detail.trim()) missing.push('รายละเอียดปัญหา');

    return missing;
  }, [firstName, lastName, department, phone, category, detail]);

  const isComplete = missingFields.length === 0;

  return (
    <ServicePage activeTab="report">
      {/* Hero banner */}
      <Box
        sx={{
          mb: '28px',
          px: { xs: '20px', md: '28px' },
          py: { xs: '18px', md: '25px' },
          borderRadius: '18px',
          background: SERVICE_COLORS.greenBanner,
          boxShadow: '0 4px 14px rgba(8, 45, 25, 0.06)',
        }}
      >
        <Typography
          component="h1"
          sx={{
            color: '#ffffff',
            fontSize: { xs: 21, md: 27 },
            fontWeight: 700,
            lineHeight: 1.35,
            letterSpacing: '-0.01em',
          }}
        >
          แจ้งซ่อมได้โดยไม่ต้องสมัครบัญชี
        </Typography>
        <Typography
          sx={{
            color: 'rgba(255,255,255,0.82)',
            fontSize: { xs: 12, md: 13.5 },
            mt: '3px',
          }}
        >
          ระบบบันทึกวันเวลาให้ และจำข้อมูลผู้แจ้งไว้ในอุปกรณ์นี้
        </Typography>
      </Box>

      {/* Form card */}
      <Box
        component="form"
        onSubmit={(event) => event.preventDefault()}
        sx={{
          bgcolor: SERVICE_COLORS.cardBg,
          borderRadius: '18px',
          border: `1px solid ${SERVICE_COLORS.cardBorder}`,
          boxShadow: '0 8px 30px rgba(17, 52, 32, 0.07)',
          overflow: 'hidden',
        }}
      >
        {/* Card header */}
        <Box
          sx={{
            minHeight: { xs: 64, md: 76 },
            px: { xs: '20px', md: '28px' },
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            borderBottom: `1px solid ${SERVICE_COLORS.divider}`,
          }}
        >
          <Typography sx={{ fontSize: { xs: 18, md: 20 }, fontWeight: 500, color: '#1c2b22' }}>
            ใบแจ้งซ่อม
          </Typography>

          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              px: '14px',
              py: '7px',
              borderRadius: '99px',
              bgcolor: SERVICE_COLORS.greenTile,
              color: SERVICE_COLORS.greenText,
              fontSize: { xs: 11.5, md: 12.5 },
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            <ClockIcon size={14} />
            16/12/2569 11:03:53
          </Box>
        </Box>

        <Box sx={{ px: { xs: '16px', md: '28px' }, pt: { xs: '16px', md: '22px' } }}>
          {/* Reporter */}
          <Box sx={SECTION_SX}>
            <Typography sx={{ fontSize: 16, fontWeight: 700, color: SERVICE_COLORS.greenText }}>
              ผู้แจ้ง
            </Typography>
            <Typography sx={{ fontSize: 12.5, color: SERVICE_COLORS.textSecondary, mt: '2px' }}>
              กรอกครั้งแรกครั้งเดียว ระบบจะจำไว้ในอุปกรณ์นี้
            </Typography>

            <Box
              sx={{
                mt: '14px',
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                columnGap: '16px',
                rowGap: '14px',
              }}
            >
              <TextField label="ชื่อ" value={firstName} onChange={setFirstName} />
              <TextField label="นามสกุล" value={lastName} onChange={setLastName} />
              <TextField
                label="แผนก"
                value={department}
                onChange={setDepartment}
                placeholder="เช่น ASRS, คลัง 1, IT"
              />
              <TextField
                label="เบอร์โทร"
                value={phone}
                onChange={setPhone}
                placeholder="0812345678 หรือเบอร์ภายใน"
              />
            </Box>
          </Box>

          {/* Job detail */}
          <Box sx={SECTION_SX}>
            <Typography sx={{ fontSize: 16, fontWeight: 700, color: SERVICE_COLORS.greenText }}>
              รายละเอียดงาน
            </Typography>
            <Typography sx={{ fontSize: 12.5, color: SERVICE_COLORS.textSecondary, mt: '2px' }}>
              เลือกประเภทและความเร่งด่วน แล้วอธิบายอาการที่พบ
            </Typography>

            <Box component="span" sx={{ ...serviceFieldLabelSx, mt: '14px' }}>
              ประเภทงาน
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {CATEGORIES.map((item) => (
                <Box
                  key={item}
                  component="button"
                  type="button"
                  onClick={() => setCategory(item)}
                  sx={CHIP_SX(category === item)}
                >
                  {item}
                </Box>
              ))}
            </Box>

            <Box component="span" sx={{ ...serviceFieldLabelSx, mt: '14px' }}>
              ความเร่งด่วน
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {URGENCIES.map((item) => (
                <Box
                  key={item}
                  component="button"
                  type="button"
                  onClick={() => setUrgency(item)}
                  sx={CHIP_SX(urgency === item)}
                >
                  {item}
                </Box>
              ))}
            </Box>

            <Box component="label" htmlFor="report-detail" sx={{ ...serviceFieldLabelSx, mt: '14px' }}>
              อธิบายปัญหา
            </Box>
            <Box
              id="report-detail"
              component="textarea"
              rows={4}
              maxLength={2000}
              value={detail}
              onChange={(event) => setDetail(event.target.value)}
              placeholder="ตัวอย่าง: สายพานโซน A มีเสียงดังผิดปกติและหยุดเป็นช่วง ๆ เริ่มพบเมื่อประมาณ 10:30 น."
              sx={{
                ...serviceInputSx,
                height: 'auto',
                minHeight: 112,
                py: '11px',
                lineHeight: 1.6,
                resize: 'vertical',
                display: 'block',
              }}
            />
            <Typography sx={{ fontSize: 12, color: SERVICE_COLORS.textSecondary, mt: '6px' }}>
              {detail.length.toLocaleString('en-US')} / 2,000 ตัวอักษร
            </Typography>
          </Box>

          {/* Attachment */}
          <Box sx={{ ...SECTION_SX, mb: '4px' }}>
            <Typography sx={{ fontSize: 16, fontWeight: 700, color: SERVICE_COLORS.greenText }}>
              รูปประกอบ{' '}
              <Box component="span" sx={{ fontSize: 12, fontWeight: 400, color: SERVICE_COLORS.textSecondary }}>
                (ไม่บังคับ)
              </Box>
            </Typography>
            <Typography sx={{ fontSize: 12.5, color: SERVICE_COLORS.textSecondary, mt: '2px' }}>
              รูปช่วยให้ช่างเตรียมเครื่องมือได้ตรงจุด ระบบจะบีบอัดก่อนอัปโหลด
            </Typography>

            <Box
              sx={{
                mt: '12px',
                px: '14px',
                py: '11px',
                borderRadius: '12px',
                border: `1px dashed ${SERVICE_COLORS.chipBorder}`,
                display: 'flex',
                alignItems: 'center',
                gap: '13px',
              }}
            >
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: '10px',
                  bgcolor: SERVICE_COLORS.greenSoft,
                  color: SERVICE_COLORS.greenText,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <ImageIcon size={21} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: SERVICE_COLORS.greenLabel }}>
                  {fileName ? `แนบรูปแล้ว: ${fileName}` : 'ยังไม่ได้แนบรูป'}
                </Typography>
                <Typography sx={{ fontSize: 11.5, color: SERVICE_COLORS.textSecondary, mt: '1px' }}>
                  ถ่ายรูปใหม่หรือเลือกภาพที่มีอยู่
                </Typography>
              </Box>
            </Box>

            <Box component="input" id="report-photo-input" type="file" accept="image/*" sx={{ display: 'none' }} onChange={(event) => setFileName(event.target.files?.[0]?.name ?? null)} />

            <Box
              sx={{
                mt: '12px',
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: '12px',
              }}
            >
              <Box
                component="label"
                htmlFor="report-photo-input"
                sx={{
                  minHeight: 74,
                  px: '16px',
                  py: '12px',
                  borderRadius: '12px',
                  bgcolor: SERVICE_COLORS.greenPrimary,
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s',
                  '&:hover': { bgcolor: SERVICE_COLORS.greenHover },
                }}
              >
                <CameraIcon size={22} />
                <Box>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.45 }}>
                    เปิดกล้องถ่ายรูป
                  </Typography>
                  <Typography sx={{ fontSize: 11, color: 'rgba(255,255,255,0.82)', mt: '1px' }}>
                    อนุญาตให้เบราว์เซอร์ใช้กล้อง
                  </Typography>
                </Box>
              </Box>

              <Box
                component="label"
                htmlFor="report-photo-input"
                sx={{
                  minHeight: 74,
                  px: '16px',
                  py: '12px',
                  borderRadius: '12px',
                  border: `1px solid ${SERVICE_COLORS.chipBorder}`,
                  bgcolor: SERVICE_COLORS.chipBg,
                  color: SERVICE_COLORS.greenLabel,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  cursor: 'pointer',
                  transition: 'border-color 0.15s, background-color 0.15s',
                  '&:hover': { bgcolor: SERVICE_COLORS.greenSoft },
                }}
              >
                <Box sx={{ color: SERVICE_COLORS.greenText, display: 'flex' }}>
                  <ImageIcon size={22} />
                </Box>
                <Box>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.45 }}>
                    เลือกจากเครื่อง
                  </Typography>
                  <Typography sx={{ fontSize: 11, color: SERVICE_COLORS.textSecondary, mt: '1px' }}>
                    เลือกรูปที่บันทึกไว้
                  </Typography>
                </Box>
              </Box>
            </Box>

            <Typography sx={{ fontSize: 12, color: SERVICE_COLORS.textSecondary, mt: '10px' }}>
              ระบบบีบอัดรูปอัตโนมัติ 1 รูปต่อใบงาน
            </Typography>
          </Box>
        </Box>

        {/* Footer */}
        <Box
          sx={{
            mt: '18px',
            px: { xs: '20px', md: '28px' },
            pt: '14px',
            pb: { xs: '18px', md: '22px' },
            borderTop: `1px solid ${SERVICE_COLORS.divider}`,
          }}
        >
          <Typography
            sx={{
              minHeight: 18,
              mb: '10px',
              fontSize: 12.5,
              fontWeight: 700,
              color: isComplete ? SERVICE_COLORS.greenText : SERVICE_COLORS.missing,
            }}
          >
            {isComplete ? 'ข้อมูลครบถ้วน พร้อมส่งใบแจ้งซ่อม' : `ยังขาด: ${missingFields.join(' · ')}`}
          </Typography>

          <Box
            component="button"
            type="submit"
            disabled={!isComplete}
            sx={{
              width: '100%',
              height: 52,
              border: 0,
              borderRadius: '12px',
              bgcolor: isComplete ? SERVICE_COLORS.greenPrimary : SERVICE_COLORS.greenTile,
              color: isComplete ? '#ffffff' : '#5f7a69',
              fontSize: 15,
              fontWeight: 700,
              fontFamily: 'inherit',
              cursor: isComplete ? 'pointer' : 'not-allowed',
              transition: 'background-color 0.15s',
              ...(isComplete && { '&:hover': { bgcolor: SERVICE_COLORS.greenHover } }),
            }}
          >
            ส่งใบแจ้งซ่อม
          </Box>
        </Box>
      </Box>
    </ServicePage>
  );
}
