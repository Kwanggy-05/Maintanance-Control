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
import Autocomplete from '@mui/material/Autocomplete';
import DialogContent from '@mui/material/DialogContent';

import { Iconify } from 'src/components/iconify';

import { s } from '../mobile/mobile-ui';
import { ALL_BRANCHES } from '../branches';
import { useIsMobile } from '../mobile/use-is-mobile';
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

const ADD_ZONE_OPTION = '__add_zone_option__';
const MAX_TICKET_PHOTOS = 4;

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
  const isMobile = useIsMobile();
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [mobileStep, setMobileStep] = useState<1 | 2 | 3>(1);
  const [options, setOptions] = useState<TicketFormOptions>(EMPTY_OPTIONS);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [location, setLocation] = useState('');
  const [zoneName, setZoneName] = useState('');
  const [urgency, setUrgency] = useState('ปกติ');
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
    setMobileStep(1);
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
    setLocation('');
    setZoneName('');
    setUrgency('ปกติ');
    setFiles([]);
    setError(null);
    setMobileStep(1);
  };

  const handleFilesPicked = (picked: FileList | null) => {
    if (!picked || picked.length === 0) return;
    const pickedFiles = Array.from(picked);
    const remaining = MAX_TICKET_PHOTOS - files.length;
    if (remaining <= 0) {
      setError(`แนบรูปได้สูงสุด ${MAX_TICKET_PHOTOS} รูป`);
      return;
    }
    setError(
      pickedFiles.length > remaining ? `แนบรูปได้สูงสุด ${MAX_TICKET_PHOTOS} รูป` : null
    );
    setFiles((prev) => [...prev, ...pickedFiles].slice(0, MAX_TICKET_PHOTOS));
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const handleCameraCapture = (file: File) => {
    if (files.length >= MAX_TICKET_PHOTOS) {
      setError(`แนบรูปได้สูงสุด ${MAX_TICKET_PHOTOS} รูป`);
      return;
    }
    setError(null);
    setFiles((prev) => [...prev, file].slice(0, MAX_TICKET_PHOTOS));
  };

  const removeFile = (index: number) => {
    setError(null);
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    if (submitting) return;
    if (!categoryId) {
      setError('กรุณาเลือกประเภทงาน');
      return;
    }
    if (!location) {
      setError('กรุณาเลือกสถานที่ (สาขา)');
      return;
    }
    if (!zoneName.trim()) {
      setError('กรุณาเลือกหรือระบุโซน');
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
    if (files.length > MAX_TICKET_PHOTOS) {
      setError(`แนบรูปได้สูงสุด ${MAX_TICKET_PHOTOS} รูป`);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('categoryId', categoryId);
      formData.append('location', location);
      const trimmedZone = zoneName.trim();
      const existingZone = options.zones.find((z) => z.name === trimmedZone);
      if (existingZone) formData.append('zoneId', existingZone.id);
      else formData.append('zoneName', trimmedZone);
      formData.append('urgency', urgency);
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

  const zoneQuery = zoneName.trim();
  const zoneQueryLower = zoneQuery.toLowerCase();
  const zoneMatches = options.zones
    .filter((z) => z.name.toLowerCase().includes(zoneQueryLower))
    .map((z) => z.name);
  const canAddZone =
    zoneQuery.length > 0 &&
    !options.zones.some((z) => z.name.toLowerCase() === zoneQueryLower);
  const zoneSelectOptions = canAddZone ? [...zoneMatches, ADD_ZONE_OPTION] : zoneMatches;

  const goMobileNext = () => {
    setError(null);
    if (mobileStep === 1) {
      if (files.length === 0) {
        setError('กรุณาแนบรูปงานที่แจ้งซ่อมอย่างน้อย 1 รูป');
        return;
      }
      setMobileStep(2);
      return;
    }
    if (mobileStep === 2) {
      if (!categoryId) {
        setError('กรุณาเลือกประเภทงาน');
        return;
      }
      if (!location) {
        setError('กรุณาเลือกสถานที่ (สาขา)');
        return;
      }
      if (!zoneName.trim()) {
        setError('กรุณาเลือกหรือระบุโซน');
        return;
      }
      if (!issue.trim()) {
        setError('กรุณาระบุปัญหาที่พบ');
        return;
      }
      setMobileStep(3);
      return;
    }
    void handleSend();
  };

  if (isMobile) {
    const selectedCategory = options.categories.find((c) => c.id === categoryId);
    const stepSubtitle =
      mobileStep === 1
        ? 'แนบรูปงานที่แจ้งซ่อมก่อน'
        : mobileStep === 2
          ? 'ระบุรายละเอียดของงานที่พบ'
          : 'ตรวจสอบข้อมูลก่อนส่งใบแจ้งซ่อม';
    const steps = [
      { step: 1 as const, label: 'รูปภาพ' },
      { step: 2 as const, label: 'รายละเอียด' },
      { step: 3 as const, label: 'ตรวจสอบ' },
    ];

    return (
      <>
        <Dialog
          open={open}
          onClose={onClose}
          sx={{ '& .MuiDialog-container': { alignItems: 'flex-end' } }}
          PaperProps={{
            sx: {
              m: 0,
              width: '100%',
              maxWidth: '100vw',
              maxHeight: '92vh',
              borderRadius: '24px 24px 0 0',
              overflow: 'hidden',
              bgcolor: '#ffffff',
              boxShadow: '0 -18px 48px rgba(3, 25, 14, 0.26)',
            },
          }}
        >
          <div
            className={s.root}
            style={{ display: 'flex', flexDirection: 'column', maxHeight: '92vh', background: '#fff' }}
          >
            <div className={s.sheetHandle} />
            <div className={s.sheetHead}>
              <div>
                <h3 className={s.sheetTitle}>แจ้งซ่อมใหม่</h3>
                <p className={s.sheetSub}>{stepSubtitle}</p>
              </div>
              <button type="button" className={s.sheetClose} onClick={onClose} aria-label="ปิด">
                <Iconify icon="mingcute:close-line" width={17} />
              </button>
            </div>

            <div className={s.sheetBody}>
              <div className={s.ntSteps} aria-label="ขั้นตอนการแจ้งซ่อม">
                {steps.map((item) => {
                  const done = item.step < mobileStep;
                  const active = item.step === mobileStep;
                  return (
                    <div
                      key={item.step}
                      className={`${s.ntStep} ${active ? s.ntStepActive : ''} ${
                        done ? s.ntStepDone : ''
                      }`}
                      aria-current={active ? 'step' : undefined}
                    >
                      <span className={s.ntStepDot}>
                        {done ? <Iconify icon="eva:checkmark-fill" width={14} /> : item.step}
                      </span>
                      <span className={s.ntStepLabel}>{item.label}</span>
                    </div>
                  );
                })}
              </div>

              {error && <div className={s.errorBox}>{error}</div>}

              {mobileStep === 1 && (
                <>
                  <div className={s.photoGrid}>
                    {files.map((file, index) => (
                      <div key={`${file.name}-${index}`} className={s.photoThumb} title={file.name}>
                        <span className={s.photoThumbTag}>รูปที่ {index + 1}</span>
                        <button
                          type="button"
                          className={s.photoThumbDel}
                          onClick={() => removeFile(index)}
                          aria-label={`ลบรูปที่ ${index + 1}`}
                        >
                          <Iconify icon="mingcute:close-line" width={12} />
                        </button>
                        <Iconify
                          icon="solar:gallery-wide-bold"
                          width={26}
                          style={{ margin: 'auto', color: '#fff', position: 'relative', zIndex: 1 }}
                        />
                      </div>
                    ))}
                    {files.length < MAX_TICKET_PHOTOS && (
                      <button
                        type="button"
                        className={s.photoAdd}
                        onClick={() => galleryInputRef.current?.click()}
                      >
                        <Iconify icon="solar:camera-add-bold" width={20} />
                        <span>เพิ่มรูป</span>
                      </button>
                    )}
                  </div>
                  <div className={`${s.rowBetween} ${s.mt8} ${s.mb10}`}>
                    <span className={`${s.small}`} style={{ fontWeight: 800 }}>
                      แนบแล้ว {files.length}/{MAX_TICKET_PHOTOS} รูป
                    </span>
                    <span className={`${s.tiny} ${s.muted}`}>รูปละไม่เกิน 10 MB</span>
                  </div>

                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={(e) => handleFilesPicked(e.target.files)}
                  />

                  <button
                    type="button"
                    className={`${s.btn} ${s.btnDark} ${s.btnBlock} ${s.mb10}`}
                    onClick={() => setCameraOpen(true)}
                    disabled={files.length >= MAX_TICKET_PHOTOS}
                  >
                    <Iconify icon="solar:camera-add-bold" width={18} />
                    เปิดกล้องถ่ายรูป
                  </button>
                  <button
                    type="button"
                    className={`${s.btn} ${s.btnOutline} ${s.btnBlock} ${s.mb12}`}
                    onClick={() => galleryInputRef.current?.click()}
                    disabled={files.length >= MAX_TICKET_PHOTOS}
                  >
                    <Iconify icon="solar:gallery-add-bold" width={18} />
                    เลือกจากเครื่อง
                  </button>

                  <div className={s.tipYellow}>
                    <Iconify icon="solar:info-circle-bold" width={16} />
                    <span>
                      ถ่ายให้เห็นจุดที่เสียหายชัดเจนและมีแสงเพียงพอ — ต้องแนบอย่างน้อย 1 รูปก่อนส่งใบแจ้งซ่อม
                    </span>
                  </div>
                </>
              )}

              {mobileStep === 2 && (
                <>
                  <div className={s.personChip}>
                    <span className={s.avatarSoft}>
                      {user?.fullName?.charAt(0) ?? 'ผ'}
                    </span>
                    <div className={s.grow}>
                      <b>{user?.fullName ?? '-'}</b>
                      <small>
                        {user?.department ?? '-'} · {nowText}
                      </small>
                    </div>
                    <span className={`${s.pill} ${s.pillNeutral}`}>ผู้แจ้ง</span>
                  </div>

                  <div className={s.field}>
                    <label className={s.fieldLabel} htmlFor="mc-nt-category-mobile">
                      ประเภทงาน
                    </label>
                    <select
                      id="mc-nt-category-mobile"
                      className={s.select}
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      disabled={optionsLoading || options.categories.length === 0}
                    >
                      {options.categories.length === 0 && (
                        <option value="">
                          {optionsLoading ? 'กำลังโหลด...' : 'ไม่มีประเภทงาน'}
                        </option>
                      )}
                      {options.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={s.field}>
                    <label className={s.fieldLabel} htmlFor="mc-nt-location-mobile">
                      สถานที่ (สาขา)
                    </label>
                    <select
                      id="mc-nt-location-mobile"
                      className={s.select}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    >
                      <option value="">เลือกสถานที่ (สาขา)</option>
                      {ALL_BRANCHES.map((branch) => (
                        <option key={branch} value={branch}>
                          {branch}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={s.field}>
                    <label className={s.fieldLabel} htmlFor="mc-nt-zone-mobile">
                      โซน
                    </label>
                    <input
                      id="mc-nt-zone-mobile"
                      className={s.input}
                      list="mc-nt-zone-options"
                      value={zoneName}
                      onChange={(e) => setZoneName(e.target.value)}
                      placeholder="ค้นหาหรือพิมพ์เพิ่มโซนใหม่"
                      disabled={optionsLoading}
                    />
                    <datalist id="mc-nt-zone-options">
                      {options.zones.map((z) => (
                        <option key={z.id} value={z.name} />
                      ))}
                    </datalist>
                  </div>

                  <div className={s.field}>
                    <div className={s.fieldLabel}>ระดับความเร่งด่วน</div>
                    <div className={s.seg}>
                      {['ปกติ', 'เร่งด่วน'].map((value) => (
                        <button
                          key={value}
                          type="button"
                          className={`${s.segBtn} ${urgency === value ? s.segActive : ''}`}
                          aria-pressed={urgency === value}
                          onClick={() => setUrgency(value)}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={s.field}>
                    <label className={s.fieldLabel} htmlFor="mc-nt-issue-mobile">
                      ปัญหาที่พบ
                    </label>
                    <textarea
                      id="mc-nt-issue-mobile"
                      className={s.textarea}
                      rows={3}
                      placeholder="อธิบายอาการที่พบ ตำแหน่งที่เสียหาย หรือความเร่งด่วน..."
                      value={issue}
                      onChange={(e) => setIssue(e.target.value)}
                    />
                  </div>
                </>
              )}

              {mobileStep === 3 && (
                <>
                  <div className={`${s.ntSummary} ${s.mb12}`}>
                    <div>
                      <span>ผู้แจ้ง</span>
                      <b>
                        {user?.fullName ?? '-'}
                        {user?.department ? ` · ${user.department}` : ''}
                      </b>
                    </div>
                    <div>
                      <span>ประเภทงาน</span>
                      <b>{selectedCategory?.name ?? '-'}</b>
                    </div>
                    <div>
                      <span>สถานที่ / โซน</span>
                      <b>
                        {location} · {zoneName}
                      </b>
                    </div>
                    <div>
                      <span>ความเร่งด่วน</span>
                      <b>{urgency}</b>
                    </div>
                    <div>
                      <span>ปัญหาที่พบ</span>
                      <b>{issue}</b>
                    </div>
                    <div>
                      <span>รูปที่แนบ</span>
                      <b>{files.length} รูป</b>
                    </div>
                  </div>
                  <div className={s.tipGreen}>
                    <Iconify icon="solar:shield-check-bold" width={16} />
                    <span>
                      ระบบจะออกเลขที่ใบแจ้งซ่อมและคิวให้อัตโนมัติหลังจากกดส่ง — ติดตามสถานะได้ที่หน้าติดตามใบแจ้งซ่อม
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className={s.sheetFoot}>
              {mobileStep > 1 && (
                <button
                  type="button"
                  className={`${s.btn} ${s.btnOutline}`}
                  onClick={() => {
                    setError(null);
                    setMobileStep((prev) => (prev === 3 ? 2 : 1));
                  }}
                >
                  ย้อนกลับ
                </button>
              )}
              <button
                type="button"
                className={`${s.btn} ${s.btnPrimary}`}
                disabled={submitting}
                onClick={goMobileNext}
              >
                {mobileStep === 3
                  ? submitting
                    ? 'กำลังส่ง...'
                    : 'ส่งใบแจ้งซ่อม'
                  : mobileStep === 1
                    ? 'ถัดไป: รายละเอียด'
                    : 'ถัดไป: ตรวจสอบ'}
                {mobileStep < 3 && <Iconify icon="eva:arrow-ios-forward-fill" width={16} />}
              </button>
            </div>
          </div>
        </Dialog>
        <CameraCaptureModal
          open={cameraOpen}
          onClose={() => setCameraOpen(false)}
          onCapture={handleCameraCapture}
        />
      </>
    );
  }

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
                  {files.length > 0
                    ? `แนบรูปแล้ว ${files.length}/${MAX_TICKET_PHOTOS} รูป`
                    : 'ยังไม่ได้แนบรูป'}
                </Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                  ถ่ายรูปใหม่หรือเลือกภาพที่มีอยู่ (สูงสุด {MAX_TICKET_PHOTOS} รูป รูปละไม่เกิน 10 MB)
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
                  disabled={files.length >= MAX_TICKET_PHOTOS}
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
                  disabled={files.length >= MAX_TICKET_PHOTOS}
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
                value={user?.phone || '089-123-4567'}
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

            <Grid size={{ xs: 12, sm: 6 }}>
              <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
                <StepBadge number={6} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  สถานที่ (สาขา)
                </Typography>
              </Stack>
              <Autocomplete
                fullWidth
                size="small"
                options={ALL_BRANCHES}
                value={location || null}
                onChange={(_, value) => setLocation(value ?? '')}
                noOptionsText="ไม่พบสาขา"
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    placeholder="พิมพ์ค้นหาหรือเลือกสาขา"
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#ffffff' } }}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
                <StepBadge number={7} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  โซน
                </Typography>
              </Stack>
              <Autocomplete
                fullWidth
                freeSolo
                size="small"
                options={zoneSelectOptions}
                filterOptions={(opts) => opts}
                getOptionLabel={(option) => (option === ADD_ZONE_OPTION ? zoneQuery : option)}
                value={zoneName}
                onChange={(_, value) => {
                  if (value === ADD_ZONE_OPTION) {
                    setZoneName(zoneQuery);
                    return;
                  }
                  setZoneName(typeof value === 'string' ? value : (value ?? ''));
                }}
                onInputChange={(_, value) => setZoneName(value)}
                disabled={optionsLoading}
                noOptionsText="ไม่พบโซน"
                renderOption={(props, option) => {
                  const { key, ...optionProps } = props;
                  if (option === ADD_ZONE_OPTION) {
                    return (
                      <Box
                        component="li"
                        key={key}
                        {...optionProps}
                        sx={{ p: 1, borderTop: `1px solid ${MC_COLORS.cardBorder}` }}
                      >
                        <Button
                          fullWidth
                          size="small"
                          variant="outlined"
                          startIcon={<Iconify icon="mingcute:add-line" width={16} />}
                          onMouseDown={(e) => e.preventDefault()}
                          sx={{ ...mcOutlinedBtnSx, height: 34 }}
                        >
                          เพิ่มโซน &quot;{zoneQuery}&quot;
                        </Button>
                      </Box>
                    );
                  }
                  return (
                    <li key={key} {...optionProps}>
                      {option}
                    </li>
                  );
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    placeholder="ค้นหาหรือพิมพ์เพิ่มโซนใหม่"
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#ffffff' } }}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
                <StepBadge number={8} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  ระดับความเร่งด่วน
                </Typography>
              </Stack>
              <Select
                fullWidth
                size="small"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value)}
                sx={{ borderRadius: '10px', bgcolor: '#ffffff' }}
              >
                <MenuItem value="ปกติ">ปกติ</MenuItem>
                <MenuItem value="เร่งด่วน">เร่งด่วน</MenuItem>
              </Select>
            </Grid>
          </Grid>

          <Box>
            <Stack direction="row" alignItems="center" sx={{ mb: 0.75 }}>
              <StepBadge number={9} />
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
