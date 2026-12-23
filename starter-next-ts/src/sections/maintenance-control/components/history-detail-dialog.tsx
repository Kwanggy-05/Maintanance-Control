'use client';

import type { RepairTicket, MaterialRequestItem } from '../mock-data';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS } from '../theme';

// ----------------------------------------------------------------------

const formatBaht = (val: number) =>
  `฿${val.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type HistoryDetailDialogProps = {
  ticket: RepairTicket | null;
  materialRequests: MaterialRequestItem[];
  onClose: () => void;
};

export function HistoryDetailDialog({
  ticket,
  materialRequests,
  onClose,
}: HistoryDetailDialogProps) {
  if (!ticket) return null;

  const total = ticket.partsCost + ticket.vatCost + ticket.extraCost;
  const parts = materialRequests.filter((m) => m.jobId === ticket.id);

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            width: 860,
            maxWidth: 'calc(100vw - 32px)',
            borderRadius: '18px',
          },
        },
      }}
    >
      <DialogTitle
        component="div"
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
          px: { xs: 2.5, sm: 3.5 },
          pt: 3,
          pb: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
            {ticket.id}
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            {ticket.issue}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose} aria-label="ปิดรายละเอียด">
          <Iconify icon="mingcute:close-line" width={20} />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ px: { xs: 2.5, sm: 3.5 }, py: 2.5 }}>
        <Box sx={{ bgcolor: '#f3f9f5', borderRadius: '14px', p: { xs: 2, sm: 2.5 } }}>
          <Grid container spacing={1.5}>
            {[
              { label: 'อาการที่พบ', value: ticket.issue },
              { label: 'ช่างผู้รับผิดชอบหลัก', value: ticket.technicianName },
              { label: 'ผู้ปฏิบัติงานร่วม', value: ticket.workingWith || 'ไม่มี' },
              { label: 'ระดับความเร่งด่วน', value: ticket.urgency ?? (ticket.critical ? 'วิกฤต' : 'ปกติ') },
              { label: 'วันที่ปิดงาน', value: ticket.closedAt || '-' },
            ].map((info) => (
              <Grid key={info.label} size={{ xs: 12, sm: 6, md: 2.4 }}>
                <Box sx={{ height: '100%', p: 1.5, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#ffffff' }}>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary, fontWeight: 700, display: 'block' }}>
                    {info.label}
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: MC_COLORS.textPrimary, mt: 0.25, wordBreak: 'break-word' }}>
                    {info.value}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>

          <Box
            sx={{
              mt: 2,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)' },
              gap: 1.25,
            }}
          >
            {[
              { label: 'ค่าอะไหล่ก่อน VAT', value: ticket.partsCost },
              { label: 'VAT อะไหล่', value: ticket.vatCost },
              { label: 'ค่าอะไหล่รวมซ่อม', value: ticket.partsCost + ticket.vatCost },
              { label: 'ค่าแรง', value: ticket.laborCost ?? 0 },
              { label: 'ค่า Service ภายนอก', value: ticket.externalServiceCost ?? 0 },
              { label: 'ค่าเดินทาง', value: ticket.travelCost ?? 0 },
              { label: 'ค่าผู้รับเหมา', value: ticket.vendorCost ?? 0 },
              {
                label: 'ค่าใช้จ่ายอื่น',
                value: Math.max(
                  ticket.extraCost -
                    (ticket.laborCost ?? 0) -
                    (ticket.externalServiceCost ?? 0) -
                    (ticket.travelCost ?? 0) -
                    (ticket.vendorCost ?? 0),
                  0
                ),
              },
            ].map((cost) => (
              <Stack
                key={cost.label}
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ px: 1.75, py: 1.25, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#fbfcfb' }}
              >
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{cost.label}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
                  {formatBaht(cost.value)}
                </Typography>
              </Stack>
            ))}
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{
                gridColumn: { xs: 'auto', md: '1 / -1' },
                px: 2,
                py: 1.5,
                borderRadius: '12px',
                bgcolor: MC_COLORS.yellowSoft,
                border: `1px solid ${MC_COLORS.yellowBorder}`,
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 700, color: MC_COLORS.yellowText }}>ค่าใช้จ่ายรวมทั้งสิ้น</Typography>
              <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.yellowText }}>
                {formatBaht(total)}
              </Typography>
            </Stack>
          </Box>

          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 2.5, mb: 1 }}>
            อะไหล่ที่เปลี่ยนในรอบนี้
          </Typography>
          {parts.length === 0 ? (
            <Box sx={{ py: 2, px: 2, borderRadius: '12px', bgcolor: '#ffffff', border: `1px solid ${MC_COLORS.cardBorder}`, textAlign: 'center' }}>
              <Typography variant="body2" sx={{ color: MC_COLORS.textMuted }}>ไม่มีการบันทึกอะไหล่ในงานนี้</Typography>
            </Box>
          ) : (
            <Stack spacing={1}>
              {parts.map((p) => (
                <Stack
                  key={p.id}
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ px: 1.75, py: 1.25, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#ffffff' }}
                >
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{p.partName}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{p.partCode} · {p.id}</Typography>
                  </Box>
                  <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                    {p.qty} {p.unit}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          )}

          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 2.5, mb: 1 }}>
            ประวัติการตรวจสอบและแก้ไข
          </Typography>
          {(ticket.repairLogs?.length ?? 0) === 0 ? (
            <Box sx={{ py: 2, px: 2, borderRadius: '12px', bgcolor: '#ffffff', border: `1px solid ${MC_COLORS.cardBorder}`, textAlign: 'center' }}>
              <Typography variant="body2" sx={{ color: MC_COLORS.textMuted }}>ยังไม่มีบันทึกการตรวจสอบ</Typography>
            </Box>
          ) : (
            <Stack spacing={1}>
              {ticket.repairLogs?.map((log) => (
                <Box
                  key={log.id}
                  sx={{ px: 1.75, py: 1.25, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#ffffff' }}
                >
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>{log.by}</Typography>
                  <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                    {log.at}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>{log.detail}</Typography>
                </Box>
              ))}
            </Stack>
          )}

          {(ticket.reporterSignatureUrl || ticket.inspectionResult) && (
            <>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary, mt: 2.5, mb: 1 }}>
                ผลการตรวจรับของผู้แจ้ง
              </Typography>
              <Box sx={{ p: 1.75, borderRadius: '12px', border: `1px solid ${MC_COLORS.cardBorder}`, bgcolor: '#ffffff' }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {ticket.inspectionResult === 'accepted' ? 'ตรวจรับผ่าน' : ticket.inspectionResult === 'rejected' ? 'ตรวจรับไม่ผ่าน' : '-'}
                  {ticket.reporterSignatureName ? ` · ${ticket.reporterSignatureName}` : ''}
                </Typography>
                {ticket.inspectionNote && (
                  <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textSecondary, mt: 0.5 }}>
                    {ticket.inspectionNote}
                  </Typography>
                )}
                {ticket.reporterSignatureUrl && (
                  <Box
                    component="img"
                    src={ticket.reporterSignatureUrl}
                    alt="ลายเซ็นผู้แจ้งตรวจรับ"
                    sx={{ display: 'block', mt: 1, maxWidth: 240, maxHeight: 90, objectFit: 'contain', border: `1px solid ${MC_COLORS.cardBorder}`, borderRadius: '8px', bgcolor: '#fff' }}
                  />
                )}
              </Box>
            </>
          )}
        </Box>
      </DialogContent>
    </Dialog>
  );
}
