'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DialogContent from '@mui/material/DialogContent';

import { Iconify } from 'src/components/iconify';

import { CURRENT_USER } from '../mock-data';
import { MC_COLORS, mcDarkBtnSx, mcOutlinedBtnSx, mcPrimaryBtnSx } from '../theme';

// ----------------------------------------------------------------------

type NewTicketModalProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: { category: string; issue: string; location: string }) => void;
};

function StepBadge({ number }: { number: number }) {
  return (
    <Box
      sx={{
        width: 24,
        height: 24,
        borderRadius: '7px',
        bgcolor: MC_COLORS.greenSoft,
        color: MC_COLORS.greenText,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 12,
        fontWeight: 800,
        mr: 1,
        flexShrink: 0,
      }}
    >
      {number}
    </Box>
  );
}

export function NewTicketModal({ open, onClose, onSubmit }: NewTicketModalProps) {
  const [category, setCategory] = useState('งานซ่อมบำรุงทั่วไป');
  const [issue, setIssue] = useState('');
  const [location, setLocation] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);

  const handleSend = () => {
    onSubmit({
      category,
      issue: issue.trim() || 'แจ้งซ่อมอุปกรณ์ทั่วไป (รายการจำลอง)',
      location: location.trim() || 'คลังสินค้าโซน A',
    });
    setIssue('');
    setLocation('');
    setFileName(null);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: '20px',
          overflow: 'hidden',
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 3,
          py: 2.25,
          borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
            แจ้งซ่อมใหม่
          </Typography>
          <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary, mt: 0.25 }}>
            แนบรูปและระบุปัญหาที่พบก่อนส่งใบแจ้งซ่อม
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <Iconify icon="mingcute:close-line" width={20} />
        </IconButton>
      </Box>

      <DialogContent sx={{ p: 3, bgcolor: '#fafbfa' }}>
        {/* Action bar inside modal matching mockup 02.png */}
        <Stack direction="row" spacing={1.25} justifyContent="flex-end" sx={{ mb: 2.5 }}>
          <Button variant="outlined" onClick={onClose} sx={mcOutlinedBtnSx}>
            ยกเลิก
          </Button>
          <Button variant="contained" onClick={handleSend} sx={mcPrimaryBtnSx}>
            ส่งใบแจ้งซ่อม
          </Button>
        </Stack>

        <Stack spacing={2}>
          {/* Step 1: Attach image */}
          <Box
            sx={{
              p: 2,
              bgcolor: '#ffffff',
              borderRadius: '14px',
              border: `1px solid ${MC_COLORS.cardBorder}`,
            }}
          >
            <Stack direction="row" alignItems="center" sx={{ mb: 1.5 }}>
              <StepBadge number={1} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                แนบรูปงานที่แจ้งซ่อม (บังคับ)
              </Typography>
            </Stack>

            <Box
              sx={{
                p: 1.75,
                borderRadius: '12px',
                border: `1px dashed ${MC_COLORS.greenBorder}`,
                bgcolor: '#f8fbf9',
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                mb: 1.5,
              }}
            >
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: '12px',
                  bgcolor: MC_COLORS.greenSoft,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: MC_COLORS.greenPrimary,
                }}
              >
                <Iconify icon="solar:gallery-wide-bold" width={24} />
              </Box>
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {fileName ? `แนบไฟล์แล้ว: ${fileName}` : 'ยังไม่ได้แนบรูป'}
                </Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                  ถ่ายรูปใหม่หรือเลือกภาพที่มีอยู่
                </Typography>
              </Box>
            </Box>

            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<Iconify icon="solar:camera-add-bold" width={20} />}
                  onClick={() => setFileName('camera-capture-mock.jpg')}
                  sx={{
                    ...mcDarkBtnSx,
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    py: 1.25,
                    px: 2,
                  }}
                >
                  <Box>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.2 }}>
                      เปิดกล้องถ่ายรูป
                    </Typography>
                    <Typography sx={{ fontSize: 10.5, opacity: 0.85, fontWeight: 400 }}>
                      อนุญาตให้เบราว์เซอร์ใช้กล้อง
                    </Typography>
                  </Box>
                </Button>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<Iconify icon="solar:gallery-add-bold" width={20} />}
                  onClick={() => setFileName('upload-sample-mock.png')}
                  sx={{
                    ...mcOutlinedBtnSx,
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    py: 1.25,
                    px: 2,
                  }}
                >
                  <Box>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.2 }}>
                      เลือกจากเครื่อง
                    </Typography>
                    <Typography sx={{ fontSize: 10.5, color: MC_COLORS.textSecondary, fontWeight: 400 }}>
                      เลือกรูปที่บันทึกไว้
                    </Typography>
                  </Box>
                </Button>
              </Grid>
            </Grid>
          </Box>

          {/* Steps 2-5 */}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
                <StepBadge number={2} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  วันที่แจ้ง
                </Typography>
              </Stack>
              <TextField
                fullWidth
                size="small"
                value="15/12/2569 22:46:34"
                InputProps={{ readOnly: true }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#f1f4f2' } }}
              />
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, mt: 0.5, display: 'block' }}>
                บันทึกวันที่และเวลาอัตโนมัติ
              </Typography>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
                <StepBadge number={3} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  ชื่อ-นามสกุลผู้แจ้ง / แผนก
                </Typography>
              </Stack>
              <Box
                sx={{
                  px: 1.5,
                  py: 1,
                  borderRadius: '10px',
                  bgcolor: '#eef3ef',
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {CURRENT_USER.name}
                </Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.greenText, fontWeight: 600 }}>
                  {CURRENT_USER.department}
                </Typography>
              </Box>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
                <StepBadge number={4} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  เบอร์โทร
                </Typography>
              </Stack>
              <TextField
                fullWidth
                size="small"
                value={CURRENT_USER.phone}
                InputProps={{ readOnly: true }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#f1f4f2' } }}
              />
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, mt: 0.5, display: 'block' }}>
                ดึงจากบัญชีผู้ใช้งาน
              </Typography>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
                <StepBadge number={5} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  ประเภทงาน
                </Typography>
              </Stack>
              <Select
                fullWidth
                size="small"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                sx={{ borderRadius: '10px', bgcolor: '#ffffff' }}
              >
                <MenuItem value="งานซ่อมบำรุงทั่วไป">งานซ่อมบำรุงทั่วไป</MenuItem>
                <MenuItem value="งานไฟฟ้า">งานไฟฟ้า</MenuItem>
                <MenuItem value="งานไอที">งานไอที</MenuItem>
                <MenuItem value="งานสาธารณูปโภค">งานสาธารณูปโภค</MenuItem>
                <MenuItem value="งานซ่อม ASRS">งานซ่อม ASRS</MenuItem>
                <MenuItem value="งาน PM ASRS">งาน PM ASRS</MenuItem>
              </Select>
            </Grid>
          </Grid>

          {/* Step 6: Issue & Location */}
          <Box>
            <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
              <StepBadge number={6} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                ปัญหาที่พบ (ระบุ)
              </Typography>
            </Stack>
            <TextField
              fullWidth
              multiline
              rows={3}
              placeholder="อธิบายอาการที่พบ ตำแหน่งที่เสียหาย หรือความเร่งด่วน..."
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '12px', bgcolor: '#ffffff' } }}
            />
          </Box>

          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
              สถานที่ / อุปกรณ์ (ถ้ามี)
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="เช่น คลัง B · เลน 4 หรือ รหัสเครื่องจักร"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#ffffff' } }}
            />
          </Box>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
