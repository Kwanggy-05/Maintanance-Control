import type { RealtimeReportState } from './use-realtime-report';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { McSectionCard } from '../components/mc-ui';
import { useJobList, useTicketPhotos } from './use-job-list';
import { ImagePreviewDialog } from '../components/image-preview';
import { mcInputSx, MC_COLORS, mcOutlinedBtnSx, TICKET_STATUS_META } from '../theme';

// ----------------------------------------------------------------------

/** The tickets behind the numbers. A row opens to show its details and photos. */
export function JobTable({ report }: { report: RealtimeReportState }) {
  const list = useJobList(report.report.tickets, report.path);
  const photos = useTicketPhotos();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <McSectionCard
      title="รายการใบแจ้งซ่อม"
      subtitle={list.countText}
      sx={{ mb: 2.5 }}
      contentSx={{ px: { xs: 2, md: 2.5 }, pb: 2.5 }}
      action={
        <TextField
          size="small"
          type="search"
          placeholder="ค้นหาเลขใบงาน อาการ ผู้แจ้ง ช่าง หรือสถานที่"
          value={list.search}
          onChange={(event) => list.setSearch(event.target.value)}
          slotProps={{ htmlInput: { 'aria-label': 'ค้นหาในรายการใบแจ้งซ่อม' } }}
          sx={{ ...mcInputSx, width: { xs: 1, sm: 340 } }}
        />
      }
    >
      {list.found.length === 0 ? (
        <Box
          sx={{
            py: 6,
            borderRadius: '12px',
            border: `1px dashed ${MC_COLORS.cardBorder}`,
            textAlign: 'center',
            color: MC_COLORS.textSecondary,
            fontWeight: 600,
          }}
        >
          {list.emptyText}
        </Box>
      ) : (
        <Box
          sx={{
            border: `1px solid ${MC_COLORS.cardBorder}`,
            borderRadius: '12px',
            overflow: 'hidden',
            bgcolor: '#ffffff',
          }}
        >
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '1.15fr 2.1fr 1.05fr 0.95fr 32px',
              gap: 1.5,
              px: 2,
              py: 1.25,
              bgcolor: MC_COLORS.surfaceTint,
              borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
              fontSize: 12.5,
              fontWeight: 700,
              color: MC_COLORS.textPrimary,
            }}
          >
            <span>ใบงาน / วันที่แจ้ง</span>
            <span>ปัญหา / ผู้แจ้ง</span>
            <span>ประเภทงาน</span>
            <span>สถานะ</span>
            <span />
          </Box>

          {list.shown.map((ticket) => {
            const st = TICKET_STATUS_META[ticket.status];
            const expanded = expandedId === ticket.id;
            return (
              <Box
                key={ticket.id}
                sx={{
                  borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                  '&:last-of-type': { borderBottom: 0 },
                }}
              >
                <Box
                  role="button"
                  tabIndex={0}
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(expanded ? null : ticket.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setExpandedId(expanded ? null : ticket.id);
                    }
                  }}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: '1.15fr 2.1fr 1.05fr 0.95fr 32px',
                    gap: 1.5,
                    alignItems: 'center',
                    px: 2,
                    py: 1.75,
                    cursor: 'pointer',
                    bgcolor: expanded ? MC_COLORS.surfaceSoft : '#ffffff',
                    '&:hover': { bgcolor: MC_COLORS.surfaceSoft },
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Box
                      component="button"
                      type="button"
                      aria-label={`คัดลอกเลขใบงาน ${ticket.id}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        void report.copyTicketId(ticket.id);
                      }}
                      onKeyDown={(event) => event.stopPropagation()}
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.5,
                        p: 0,
                        border: 0,
                        bgcolor: 'transparent',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontSize: 14,
                        fontWeight: 800,
                        color: MC_COLORS.greenDark,
                        '&:hover': { color: MC_COLORS.greenMid },
                      }}
                    >
                      {ticket.id}
                      <Iconify icon="solar:copy-bold" width={13} />
                    </Box>
                    <Typography
                      variant="caption"
                      sx={{ display: 'block', color: MC_COLORS.textMuted }}
                    >
                      {ticket.createdAt}
                    </Typography>
                  </Box>

                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      noWrap
                      title={ticket.issue}
                      sx={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.4 }}
                    >
                      {ticket.issue}
                    </Typography>
                    <Typography
                      variant="caption"
                      noWrap
                      title={`${ticket.reporterName} · ${ticket.reporterDept}`}
                      sx={{ display: 'block', color: MC_COLORS.textSecondary }}
                    >
                      {ticket.reporterName} · {ticket.reporterDept}
                    </Typography>
                  </Box>

                  <Box
                    component="span"
                    sx={{
                      justifySelf: 'start',
                      px: 1.25,
                      py: 0.3,
                      borderRadius: 99,
                      bgcolor: MC_COLORS.greenSoft,
                      color: MC_COLORS.greenText,
                      fontSize: 11.5,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {ticket.category}
                  </Box>

                  <Box
                    component="span"
                    sx={{
                      justifySelf: 'start',
                      px: 1.25,
                      py: 0.3,
                      borderRadius: 99,
                      bgcolor: st.bgColor,
                      color: st.textColor,
                      fontSize: 11.5,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {st.label}
                  </Box>

                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: MC_COLORS.greenText,
                    }}
                  >
                    <Iconify
                      icon={expanded ? 'eva:arrow-ios-downward-fill' : 'eva:arrow-ios-forward-fill'}
                      width={18}
                    />
                  </Box>
                </Box>

                {expanded && (
                  <Box sx={{ px: 2, pb: 2, bgcolor: MC_COLORS.surfaceSoft }}>
                    <Grid container spacing={1.25}>
                      {[
                        { label: 'อาการที่พบ', value: ticket.issue },
                        { label: 'ช่างผู้รับงาน', value: ticket.technicianName },
                        { label: 'ระดับความเร่งด่วน', value: ticket.urgency || 'ปกติ' },
                        {
                          label: 'ผู้แจ้ง / แผนก',
                          value: `${ticket.reporterName} · ${ticket.reporterDept}`,
                        },
                        { label: 'เบอร์โทร', value: ticket.reporterPhone || '-' },
                        { label: 'สถานที่ (สาขา)', value: ticket.location || '-' },
                        { label: 'โซน', value: ticket.zone || '-' },
                        { label: 'ระยะเวลา', value: ticket.durationText },
                      ].map((cell) => (
                        <Grid
                          key={cell.label}
                          size={{ xs: 12, sm: 6, lg: cell.label === 'อาการที่พบ' ? 12 : 3 }}
                        >
                          <Box
                            sx={{
                              p: 1.25,
                              height: '100%',
                              borderRadius: '10px',
                              bgcolor: '#ffffff',
                              border: `1px solid ${MC_COLORS.cardBorder}`,
                            }}
                          >
                            <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                              {cell.label}
                            </Typography>
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 700,
                                overflowWrap: 'anywhere',
                                wordBreak: 'break-word',
                              }}
                            >
                              {cell.value}
                            </Typography>
                          </Box>
                        </Grid>
                      ))}
                    </Grid>

                    <Grid container spacing={2} sx={{ mt: 0.5 }}>
                      {[
                        {
                          type: 'reporter_photo' as const,
                          placeholder: 'ไม่มีรูปแจ้งซ่อม',
                          label: 'รูปแจ้งซ่อม',
                        },
                        {
                          type: 'closing_photo' as const,
                          placeholder: 'ยังไม่มีรูปปิดงาน',
                          label: 'รูปหลังซ่อม / ปิดงาน',
                        },
                      ].map((slot) => {
                        const slotPhotos = (ticket.photos ?? []).filter(
                          (photo) => photo.type === slot.type
                        );
                        return (
                          <Grid key={slot.type} size={{ xs: 12, sm: 6 }}>
                            {slotPhotos.length > 0 ? (
                              <Box
                                sx={{
                                  display: 'grid',
                                  gridTemplateColumns:
                                    slotPhotos.length > 1
                                      ? 'repeat(2, minmax(0, 1fr))'
                                      : 'minmax(0, 1fr)',
                                  gap: 1,
                                }}
                              >
                                {slotPhotos.map((photo) => (
                                  <Box
                                    key={photo.id}
                                    component="button"
                                    type="button"
                                    title={photo.fileName}
                                    aria-label={`ดูตัวอย่าง${photo.fileName || slot.label}`}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      photos.open(ticket, photo.id);
                                    }}
                                    onKeyDown={(event) => event.stopPropagation()}
                                    sx={{
                                      width: '100%',
                                      p: 0,
                                      border: 0,
                                      bgcolor: 'transparent',
                                      cursor: 'zoom-in',
                                      display: 'block',
                                      borderRadius: '12px',
                                      overflow: 'hidden',
                                    }}
                                  >
                                    <Box
                                      component="img"
                                      src={photo.url}
                                      alt={photo.fileName || slot.label}
                                      sx={{
                                        width: '100%',
                                        height: slotPhotos.length > 1 ? 110 : 150,
                                        objectFit: 'cover',
                                        borderRadius: '12px',
                                        border: `1px solid ${MC_COLORS.cardBorder}`,
                                        bgcolor: MC_COLORS.neutralSoft,
                                        display: 'block',
                                        transition: 'transform 0.2s ease',
                                        '&:hover': { transform: 'scale(1.03)' },
                                      }}
                                    />
                                  </Box>
                                ))}
                              </Box>
                            ) : (
                              <Box
                                sx={{
                                  height: 150,
                                  borderRadius: '12px',
                                  bgcolor: MC_COLORS.neutralSoft,
                                  border: `1px solid ${MC_COLORS.cardBorder}`,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: MC_COLORS.textMuted,
                                  fontWeight: 600,
                                }}
                              >
                                {slot.placeholder}
                              </Box>
                            )}
                            <Typography
                              variant="caption"
                              sx={{
                                display: 'block',
                                textAlign: 'center',
                                mt: 0.75,
                                fontWeight: 700,
                              }}
                            >
                              {slot.label}
                            </Typography>
                          </Grid>
                        );
                      })}
                    </Grid>
                  </Box>
                )}
              </Box>
            );
          })}
          {list.canShowMore && (
            <Box sx={{ py: 1.25, textAlign: 'center' }}>
              <Button
                size="small"
                variant="outlined"
                onClick={() => list.toggleShowAll()}
                sx={mcOutlinedBtnSx}
              >
                {list.showAll ? 'แสดง 10 รายการแรก' : `ดูทั้งหมด (${list.found.length} รายการ)`}
              </Button>
            </Box>
          )}
        </Box>
      )}
      <ImagePreviewDialog {...photos.dialog} />
    </McSectionCard>
  );
}
