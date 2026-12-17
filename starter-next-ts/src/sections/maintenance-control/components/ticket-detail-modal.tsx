'use client';

import type { RepairTicket } from '../mock-data';
import type { TicketFormOptions } from '../actions';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import Select from '@mui/material/Select';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { StatusPill } from './status-legend';
import { useMcCurrentUser } from '../context/current-user-context';
import { updateTicketStatus, updateTicketDetails, getTicketFormOptions } from '../actions';
import {
  MC_COLORS,
  mcPrimaryBtnSx,
  type TicketStatus,
  TICKET_STATUS_META,
} from '../theme';

// ----------------------------------------------------------------------

type Props = {
  ticket: RepairTicket | null;
  onClose: () => void;
  onUpdated?: (ticket: RepairTicket) => void;
};

const EMPTY_OPTIONS: TicketFormOptions = {
  categories: [],
  zones: [],
  sections: [],
  assets: [],
};

const fieldLabelSx = {
  fontSize: 12.5,
  fontWeight: 600,
  color: MC_COLORS.textSecondary,
  mb: 0.4,
} as const;

const fieldValueSx = {
  fontSize: 14.5,
  fontWeight: 700,
  color: MC_COLORS.textPrimary,
} as const;

const inputSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#ffffff',
    borderRadius: '10px',
    fontSize: 14,
    '& fieldset': { borderColor: MC_COLORS.cardBorder },
  },
  '& .MuiInputBase-input::placeholder': {
    color: MC_COLORS.textMuted,
    opacity: 1,
  },
} as const;

export function TicketDetailModal({ ticket, onClose, onUpdated }: Props) {
  const currentUser = useMcCurrentUser();
  const canEdit = Boolean(currentUser && (currentUser.roles.technician || currentUser.roles.admin));

  const [nextStatus, setNextStatus] = useState<TicketStatus>('accepted');
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [options, setOptions] = useState<TicketFormOptions>(EMPTY_OPTIONS);
  const [optionsLoading, setOptionsLoading] = useState(false);

  const [form, setForm] = useState({
    categoryId: '',
    deviceName: '',
    location: '',
    zoneId: '',
    assetId: '',
    assetCode: '',
    breakdownGroup: '',
    urgency: 'ปกติ',
    issue: '',
  });

  useEffect(() => {
    if (!ticket) return;
    setNextStatus(ticket.status);
    setSavedNotice(false);
    setError(null);
    setForm({
      categoryId: ticket.categoryId ?? '',
      deviceName: ticket.deviceName ?? '',
      location: ticket.location ?? '',
      zoneId: ticket.zoneId ?? '',
      assetId: ticket.assetId ?? '',
      assetCode: ticket.assetCode ?? '',
      breakdownGroup: ticket.breakdownGroup ?? '',
      urgency: ticket.urgency ?? 'ปกติ',
      issue: ticket.issue,
    });

    setOptionsLoading(true);
    getTicketFormOptions()
      .then((res) => {
        setOptions(res);
        setForm((prev) => {
          const matchedCategory =
            prev.categoryId ||
            res.categories.find((c) => c.name === ticket.category)?.id ||
            '';
          const matchedZone =
            prev.zoneId || res.zones.find((z) => z.name === ticket.zone)?.id || '';
          const matchedAsset =
            prev.assetId || res.assets.find((a) => a.code === ticket.assetCode)?.id || '';
          return {
            ...prev,
            categoryId: matchedCategory,
            zoneId: matchedZone,
            assetId: matchedAsset,
          };
        });
      })
      .catch(() => setOptions(EMPTY_OPTIONS))
      .finally(() => setOptionsLoading(false));
  }, [ticket]);

  if (!ticket) return null;

  const closerName = ticket.closerName || ticket.technicianName || '-';
  const lastUpdatedBy = ticket.closerName || ticket.technicianName || '-';
  const lastUpdatedAt = ticket.closedAt || ticket.acceptedAt || ticket.createdAt;
  const inspectionResult = ticket.status === 'closed' ? 'ใช้ได้แล้ว' : 'อยู่ระหว่างดำเนินการ';
  const repairResult = ticket.status === 'closed' ? 'ใช้ได้แล้ว' : '-';

  const handleSave = async () => {
    if (!ticket || saving) return;
    if (!canEdit) {
      setError('ไม่มีสิทธิ์แก้ไขใบงาน (ต้องเป็นช่างผู้ซ่อมหรือ Admin)');
      return;
    }
    if (!form.categoryId) {
      setError('กรุณาเลือกประเภทงาน');
      return;
    }
    if (!form.issue.trim()) {
      setError('กรุณาระบุอาการที่พบ');
      return;
    }

    setSaving(true);
    setError(null);
    setSavedNotice(false);

    try {
      const detailsRes = await updateTicketDetails(ticket.id, {
        categoryId: form.categoryId,
        deviceName: form.deviceName,
        location: form.location,
        zoneId: form.zoneId,
        assetId: form.assetId,
        assetCode: form.assetCode,
        breakdownGroup: form.breakdownGroup,
        urgency: form.urgency,
        issue: form.issue,
      });
      if (!detailsRes.ok) {
        setError(detailsRes.error);
        return;
      }

      let finalStatus = ticket.status;
      if (nextStatus !== ticket.status) {
        const statusRes = await updateTicketStatus(ticket.id, nextStatus);
        if (!statusRes.ok) {
          setError(statusRes.error);
          return;
        }
        finalStatus = nextStatus;
      }

      const selectedCategory = options.categories.find((c) => c.id === form.categoryId);
      const selectedZone = options.zones.find((z) => z.id === form.zoneId);
      const selectedAsset = options.assets.find((a) => a.id === form.assetId);

      const updated: RepairTicket = {
        ...ticket,
        category: (selectedCategory?.name ?? ticket.category) as RepairTicket['category'],
        categoryId: form.categoryId,
        categoryShort: selectedCategory ? selectedCategory.name.slice(0, 2) : ticket.categoryShort,
        deviceName: form.deviceName.trim() || undefined,
        location: form.location.trim(),
        zone: selectedZone?.name,
        zoneId: form.zoneId || undefined,
        assetId: form.assetId || undefined,
        assetCode: (selectedAsset?.code ?? form.assetCode.trim()) || undefined,
        breakdownGroup: form.breakdownGroup.trim() || undefined,
        urgency: form.urgency as RepairTicket['urgency'],
        issue: form.issue.trim(),
        status: finalStatus,
        queueNo:
          finalStatus === 'closed' || finalStatus === 'cancelled' ? null : ticket.queueNo,
      };

      onUpdated?.(updated);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกการแก้ไขไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      anchor="right"
      open={Boolean(ticket)}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 560, md: 760, lg: 860 },
          maxWidth: '100vw',
          bgcolor: '#ffffff',
          boxShadow: '-12px 0 40px rgba(6, 61, 34, 0.18)',
        },
      }}
      slotProps={{
        backdrop: { sx: { bgcolor: 'rgba(4, 32, 18, 0.55)' } },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 2,
          bgcolor: '#ffffff',
          px: { xs: 2.5, md: 4 },
          py: 2.25,
          borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Typography sx={{ fontSize: 16, fontWeight: 800, color: MC_COLORS.greenDark }}>
          {ticket.id}
        </Typography>
        <IconButton
          onClick={onClose}
          aria-label="ปิดรายละเอียด"
          sx={{
            width: 40,
            height: 40,
            borderRadius: '10px',
            border: `1px solid ${MC_COLORS.cardBorder}`,
            bgcolor: '#ffffff',
            color: MC_COLORS.textPrimary,
            '&:hover': { bgcolor: MC_COLORS.greenSoft },
          }}
        >
          <Iconify icon="mingcute:close-line" width={20} />
        </IconButton>
      </Box>

      {/* Body */}
      <Box sx={{ px: { xs: 2.5, md: 4 }, py: 3, overflowY: 'auto', flex: 1 }}>
        <Stack spacing={2.25}>
          <Box>
            <StatusPill status={ticket.status} />
            <Typography
              component="h2"
              sx={{
                mt: 1.5,
                fontSize: { xs: 22, md: 26 },
                fontWeight: 700,
                lineHeight: 1.35,
                color: MC_COLORS.textPrimary,
              }}
            >
              {ticket.issue}
            </Typography>
          </Box>

          {/* Duration highlight */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'stretch',
              borderRadius: '16px',
              bgcolor: '#eef5f0',
              overflow: 'hidden',
            }}
          >
            <Box sx={{ width: 5, bgcolor: MC_COLORS.greenPrimary, flexShrink: 0 }} />
            <Box sx={{ px: 2.5, py: 2.25 }}>
              <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, fontWeight: 600 }}>
                ระยะเวลาดำเนินการ
              </Typography>
              <Typography sx={{ fontSize: 28, fontWeight: 800, color: MC_COLORS.greenDark, lineHeight: 1.25 }}>
                {ticket.durationText}
              </Typography>
              <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.25 }}>
                เริ่มแจ้ง {ticket.createdAt}
              </Typography>
            </Box>
          </Box>

          {/* Detail grid */}
          <Grid container spacing={{ xs: 2, md: 2.5 }} rowSpacing={2.25}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>ประเภทงาน</Typography>
              <Typography sx={fieldValueSx}>{ticket.category}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>ส่วนงานรับผิดชอบ</Typography>
              <Typography sx={fieldValueSx}>{ticket.section}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>ผู้แจ้ง</Typography>
              <Typography sx={fieldValueSx}>{ticket.reporterName}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>แผนก</Typography>
              <Typography sx={fieldValueSx}>{ticket.reporterDept || '-'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>เบอร์โทรผู้แจ้ง</Typography>
              <Typography sx={fieldValueSx}>{ticket.reporterPhone ?? '-'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>ช่างผู้รับงาน</Typography>
              <Typography sx={fieldValueSx}>{ticket.technicianName || '-'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>เบอร์โทรช่าง</Typography>
              <Typography sx={fieldValueSx}>{ticket.technicianPhone ?? '-'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>ระดับ</Typography>
              <Typography sx={fieldValueSx}>{ticket.urgency ?? 'ปกติ'}</Typography>
            </Grid>
          </Grid>

          <Divider />

          <Box>
            <Typography sx={{ fontSize: 15, fontWeight: 700, color: MC_COLORS.textPrimary, mb: 0.5 }}>
              ปัญหาที่พบ
            </Typography>
            <Typography sx={{ fontSize: 14.5, color: MC_COLORS.textPrimary, lineHeight: 1.6 }}>
              {ticket.issue}
            </Typography>
          </Box>

          {/* Latest update */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'stretch',
              borderRadius: '12px',
              bgcolor: '#eef5f0',
              overflow: 'hidden',
            }}
          >
            <Box sx={{ width: 4, bgcolor: MC_COLORS.greenPrimary, flexShrink: 0 }} />
            <Box sx={{ px: 2.25, py: 1.75 }}>
              <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: MC_COLORS.textPrimary }}>
                อัปเดตล่าสุดโดย {lastUpdatedBy}
              </Typography>
              <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.25 }}>
                {lastUpdatedAt}
              </Typography>
              <Typography sx={{ fontSize: 13.5, color: MC_COLORS.textPrimary, mt: 0.75 }}>
                ตรวจสอบ: {inspectionResult} · การแก้ไข: {repairResult}
              </Typography>
            </Box>
          </Box>

          {/* Admin edit card */}
          <Box
            sx={{
              p: { xs: 2.25, md: 2.75 },
              borderRadius: '16px',
              bgcolor: '#f3f8f4',
              border: `1px solid ${MC_COLORS.cardBorder}`,
            }}
          >
            <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.textPrimary }}>
              Admin แก้ไขข้อมูลเอกสาร
            </Typography>
            <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.5, mb: 2 }}>
              การเปลี่ยนสถานะต้องผ่านขั้นตอนงานช่างเพื่อให้มีประวัติครบถ้วน
            </Typography>

            {!canEdit && (
              <Alert severity="info" sx={{ mb: 2 }}>
                บัญชีนี้ดูข้อมูลได้อย่างเดียว (แก้ไขได้เฉพาะช่างผู้ซ่อมหรือ Admin)
              </Alert>
            )}
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}

            <Grid container spacing={1.75}>
              {canEdit && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>สถานะงาน</Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as TicketStatus)}
                    sx={{
                      bgcolor: '#ffffff',
                      borderRadius: '10px',
                      fontSize: 14,
                      '& .MuiOutlinedInput-notchedOutline': { borderColor: MC_COLORS.cardBorder },
                    }}
                  >
                    {(Object.keys(TICKET_STATUS_META) as TicketStatus[]).map((key) => (
                      <MenuItem key={key} value={key}>
                        {TICKET_STATUS_META[key].label}
                      </MenuItem>
                    ))}
                  </Select>
                </Grid>
              )}
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>ประเภทงาน</Typography>
                <Select
                  size="small"
                  fullWidth
                  value={form.categoryId}
                  onChange={(e) => setForm((prev) => ({ ...prev, categoryId: e.target.value }))}
                  disabled={optionsLoading}
                  sx={{
                    bgcolor: '#ffffff',
                    borderRadius: '10px',
                    fontSize: 14,
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: MC_COLORS.cardBorder },
                  }}
                >
                  {options.categories.length === 0 && (
                    <MenuItem value="">{optionsLoading ? 'กำลังโหลด...' : 'ไม่มีข้อมูล'}</MenuItem>
                  )}
                  {options.categories.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.name}
                    </MenuItem>
                  ))}
                </Select>
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>ชื่ออุปกรณ์</Typography>
                <TextField
                  size="small"
                  fullWidth
                  value={form.deviceName}
                  onChange={(e) => setForm((prev) => ({ ...prev, deviceName: e.target.value }))}
                  sx={inputSx}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>สถานที่</Typography>
                <TextField
                  size="small"
                  fullWidth
                  value={form.location}
                  onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                  sx={inputSx}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>โซน</Typography>
                <Select
                  size="small"
                  fullWidth
                  displayEmpty
                  value={form.zoneId}
                  onChange={(e) => setForm((prev) => ({ ...prev, zoneId: e.target.value }))}
                  sx={{
                    bgcolor: '#ffffff',
                    borderRadius: '10px',
                    fontSize: 14,
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: MC_COLORS.cardBorder },
                  }}
                >
                  <MenuItem value="">ไม่ระบุโซน</MenuItem>
                  {options.zones.map((z) => (
                    <MenuItem key={z.id} value={z.id}>
                      {z.name}
                    </MenuItem>
                  ))}
                </Select>
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>เครื่องจักร / Machine Master</Typography>
                <Select
                  size="small"
                  fullWidth
                  displayEmpty
                  value={form.assetId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const asset = options.assets.find((a) => a.id === nextId);
                    setForm((prev) => ({
                      ...prev,
                      assetId: nextId,
                      assetCode: asset?.code ?? '',
                    }));
                  }}
                  sx={{
                    bgcolor: '#ffffff',
                    borderRadius: '10px',
                    fontSize: 14,
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: MC_COLORS.cardBorder },
                  }}
                >
                  <MenuItem value="">ไม่ผูกอุปกรณ์</MenuItem>
                  {options.assets.map((a) => (
                    <MenuItem key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </MenuItem>
                  ))}
                </Select>
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>Machine / Asset Code</Typography>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="เช่น CRN-A01"
                  value={form.assetCode}
                  onChange={(e) => setForm((prev) => ({ ...prev, assetCode: e.target.value }))}
                  sx={inputSx}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>กลุ่ม Breakdown</Typography>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="เช่น Brake Fault / Motor Trip"
                  value={form.breakdownGroup}
                  onChange={(e) => setForm((prev) => ({ ...prev, breakdownGroup: e.target.value }))}
                  sx={inputSx}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>ระดับความเร่งด่วน</Typography>
                <Select
                  size="small"
                  fullWidth
                  value={form.urgency}
                  onChange={(e) => setForm((prev) => ({ ...prev, urgency: e.target.value }))}
                  sx={{
                    bgcolor: '#ffffff',
                    borderRadius: '10px',
                    fontSize: 14,
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: MC_COLORS.cardBorder },
                  }}
                >
                  <MenuItem value="ปกติ">ปกติ</MenuItem>
                  <MenuItem value="เร่งด่วน">เร่งด่วน</MenuItem>
                  <MenuItem value="วิกฤต">วิกฤต</MenuItem>
                </Select>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Typography sx={fieldLabelSx}>อาการที่พบ</Typography>
                <TextField
                  fullWidth
                  multiline
                  minRows={3}
                  value={form.issue}
                  onChange={(e) => setForm((prev) => ({ ...prev, issue: e.target.value }))}
                  sx={inputSx}
                />
              </Grid>
            </Grid>

            <Button
              fullWidth
              onClick={handleSave}
              disabled={!canEdit || saving}
              sx={{
                ...mcPrimaryBtnSx,
                mt: 2,
                py: 1.4,
                borderRadius: '10px',
                fontSize: 15,
              }}
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไขเอกสาร'}
            </Button>
            {savedNotice && (
              <Typography sx={{ mt: 1, fontSize: 12.5, fontWeight: 600, color: MC_COLORS.greenText, textAlign: 'center' }}>
                บันทึกการแก้ไขเอกสารแล้ว
              </Typography>
            )}
          </Box>

          {/* Technician repair log */}
          <Box
            sx={{
              p: { xs: 2.25, md: 2.75 },
              borderRadius: '16px',
              bgcolor: '#f3f8f4',
              border: `1px solid ${MC_COLORS.cardBorder}`,
            }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
              <Box>
                <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.textPrimary }}>
                  บันทึกการซ่อมโดยช่าง
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.5 }}>
                  การตรวจสอบ · การแก้ไข · อะไหล่ที่เปลี่ยน
                </Typography>
              </Box>
              <Box
                sx={{
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 99,
                  bgcolor: '#ffffff',
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                  fontSize: 12,
                  fontWeight: 700,
                  color: MC_COLORS.textPrimary,
                  whiteSpace: 'nowrap',
                }}
              >
                {ticket.repairLogs?.length ?? 0} บันทึก
              </Box>
            </Stack>

            <Divider sx={{ my: 2 }} />

            <Typography sx={{ fontSize: 14.5, fontWeight: 600, color: MC_COLORS.textPrimary, mb: 1.5 }}>
              ประวัติการตรวจสอบและแก้ไข
            </Typography>

            {(ticket.repairLogs?.length ?? 0) === 0 ? (
              <Box
                sx={{
                  py: 3,
                  px: 2,
                  borderRadius: '12px',
                  bgcolor: '#ffffff',
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                  textAlign: 'center',
                  fontSize: 13.5,
                  color: MC_COLORS.textSecondary,
                }}
              >
                ยังไม่มีบันทึกการตรวจสอบหรือการแก้ไข
              </Box>
            ) : (
              <Stack spacing={1.25}>
                {ticket.repairLogs?.map((log) => (
                  <Box
                    key={log.id}
                    sx={{
                      p: 1.75,
                      borderRadius: '12px',
                      bgcolor: '#ffffff',
                      border: `1px solid ${MC_COLORS.cardBorder}`,
                    }}
                  >
                    <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>{log.by}</Typography>
                    <Typography sx={{ fontSize: 12, color: MC_COLORS.textSecondary, mt: 0.25 }}>
                      {log.at}
                    </Typography>
                    <Typography sx={{ fontSize: 13.5, mt: 0.75 }}>{log.detail}</Typography>
                  </Box>
                ))}
              </Stack>
            )}
          </Box>

          {/* Closing evidence */}
          <Box
            sx={{
              p: { xs: 2.25, md: 2.75 },
              mb: 1,
              borderRadius: '16px',
              bgcolor: '#f3f8f4',
              border: `1px solid ${MC_COLORS.cardBorder}`,
            }}
          >
            <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.textPrimary, mb: 2 }}>
              หลักฐานการปิดงาน
            </Typography>

            <Grid container spacing={1.75}>
              {[
                { label: 'ผู้ปิดงาน', value: closerName },
                { label: 'ช่างผู้รับผิดชอบหลัก', value: ticket.technicianName || '-' },
                { label: 'ผู้ปฏิบัติงานร่วม', value: ticket.workingWith ?? 'ไม่มี' },
                { label: 'ผู้รับบริการ', value: ticket.serviceReceiver ?? '-' },
              ].map((item) => (
                <Grid key={item.label} size={{ xs: 12, sm: 6 }}>
                  <Box
                    sx={{
                      height: '100%',
                      px: 2,
                      py: 2,
                      borderRadius: '12px',
                      bgcolor: '#ffffff',
                      border: `1px solid ${MC_COLORS.cardBorder}`,
                      textAlign: 'center',
                    }}
                  >
                    <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                      {item.label}
                    </Typography>
                    <Typography sx={{ fontSize: 14.5, fontWeight: 700, color: MC_COLORS.greenDark, mt: 0.5 }}>
                      {item.value}
                    </Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Box>
        </Stack>
      </Box>
    </Drawer>
  );
}
