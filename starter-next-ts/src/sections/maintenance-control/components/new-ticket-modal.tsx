'use client';

import type { TicketFormOptions } from '../types';

import { useRef, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Select from '@mui/material/Select';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DialogContent from '@mui/material/DialogContent';

import { Iconify } from 'src/components/iconify';

import { CameraCaptureModal } from './camera-capture-modal';
import { useMcCurrentUser } from '../context/current-user-context';
import { createTicket, getTicketFormOptions } from '../api-client';
import { MC_COLORS, mcDarkBtnSx, mcPrimaryBtnSx, mcOutlinedBtnSx } from '../theme';

// ----------------------------------------------------------------------

type NewTicketModalProps = {
  open: boolean;
  onClose: () => void;
  onCreated?: (ticketNo: string) => void;
};

const EMPTY_OPTIONS: TicketFormOptions = {
  categories: [],
  zones: [],
  sections: [],
  assets: [],
  technicians: [],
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

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function NewTicketModal({ open, onClose, onCreated }: NewTicketModalProps) {
  const user = useMcCurrentUser();
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [options, setOptions] = useState<TicketFormOptions>(EMPTY_OPTIONS);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [issue, setIssue] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [nowText, setNowText] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setCameraOpen(false);
      return;
    }
    setError(null);
    setOptionsLoading(true);
    getTicketFormOptions()
      .then((res) => {
        setOptions(res);
        setCategoryId((prev) =>
          res.categories.some((c) => c.id === prev) ? prev : (res.categories[0]?.id ?? '')
        );
      })
      .catch(() => setOptions(EMPTY_OPTIONS))
      .finally(() => setOptionsLoading(false));

    const now = new Date();
    setNowText(
      new Intl.DateTimeFormat('th-TH', {
        timeZone: 'Asia/Bangkok',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).format(now)
    );
  }, [open]);

  const resetForm = () => {
    setIssue('');
    setFiles([]);
    setError(null);
  };

  const handleFilesPicked = (picked: FileList | null) => {
    if (!picked || picked.length === 0) return;
    setError(null);
    setFiles((prev) => [...prev, ...Array.from(picked)]);
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const handleCameraCapture = (file: File) => {
    setError(null);
    setFiles((prev) => [...prev, file]);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    if (submitting) return;
    if (!categoryId) {
      setError('กรุณาเลือกประเภทงาน');
      return;
    }
    if (!issue.trim()) {
      setError('กรุณาระบุปัญหาที่พบ');
      return;
    }
    if (files.length === 0) {
      setError('กรุณาแนบรูปงานที่แจ้งซ่อมอย่างน้อย 1 รูป');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('categoryId', categoryId);
      formData.append('issue', issue.trim());
      files.forEach((file) => formData.append('photos', file));

      const res = await createTicket(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      resetForm();
      onCreated?.(res.ticketNo);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ส่งใบแจ้งซ่อมไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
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
        <Stack direction="row" spacing={1.25} justifyContent="flex-end" sx={{ mb: 2.5 }}>
          <Button variant="outlined" onClick={onClose} sx={mcOutlinedBtnSx}>
            ยกเลิก
          </Button>
          <Button variant="contained" onClick={handleSend} disabled={submitting} sx={mcPrimaryBtnSx}>
            {submitting ? 'กำลังส่ง...' : 'ส่งใบแจ้งซ่อม'}
          </Button>
        </Stack>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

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
                  flexShrink: 0,
                }}
              >
                <Iconify icon="solar:gallery-wide-bold" width={24} />
              </Box>
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {files.length > 0 ? `แนบรูปแล้ว ${files.length} รูป` : 'ยังไม่ได้แนบรูป'}
                </Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                  ถ่ายรูปใหม่หรือเลือกภาพที่มีอยู่ (สูงสุด 10 MB ต่อรูป)
                </Typography>
              </Box>
            </Box>

            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => handleFilesPicked(e.target.files)}
            />

            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<Iconify icon="solar:camera-add-bold" width={20} />}
                  onClick={() => setCameraOpen(true)}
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
                      ถ่ายภาพด้วยกล้องอุปกรณ์
                    </Typography>
                  </Box>
                </Button>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<Iconify icon="solar:gallery-add-bold" width={20} />}
                  onClick={() => galleryInputRef.current?.click()}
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
                      เลือกรูปที่บันทึกไว้ได้หลายรูป
                    </Typography>
                  </Box>
                </Button>
              </Grid>
            </Grid>

            {files.length > 0 && (
              <Stack spacing={1} sx={{ mt: 1.5 }}>
                {files.map((file, index) => (
                  <Stack
                    key={`${file.name}-${index}`}
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{
                      px: 1.5,
                      py: 1,
                      borderRadius: '10px',
                      bgcolor: '#f4f7f5',
                      border: `1px solid ${MC_COLORS.cardBorder}`,
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }} noWrap>
                        {file.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                        {formatBytes(file.size)}
                      </Typography>
                    </Box>
                    <IconButton size="small" onClick={() => removeFile(index)} aria-label="ลบรูป">
                      <Iconify icon="mingcute:close-line" width={16} />
                    </IconButton>
                  </Stack>
                ))}
              </Stack>
            )}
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
                value={nowText}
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
                  minHeight: 40,
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {user?.fullName ?? '-'}
                </Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.greenText, fontWeight: 600 }}>
                  {user?.department ?? '-'}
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
                value={user?.phone ?? '-'}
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
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={optionsLoading || options.categories.length === 0}
                sx={{ borderRadius: '10px', bgcolor: '#ffffff' }}
              >
                {options.categories.length === 0 && (
                  <MenuItem value="">{optionsLoading ? 'กำลังโหลด...' : 'ไม่มีประเภทงาน'}</MenuItem>
                )}
                {options.categories.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.name}
                  </MenuItem>
                ))}
              </Select>
            </Grid>
          </Grid>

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

          <Divider />
        </Stack>
      </DialogContent>
    </Dialog>
    <CameraCaptureModal
      open={cameraOpen}
      onClose={() => setCameraOpen(false)}
      onCapture={handleCameraCapture}
    />
    </>
  );
}
