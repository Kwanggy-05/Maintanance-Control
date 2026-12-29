'use client';

import type { TicketPhoto } from '../mock-data';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';

import { MC_COLORS } from '../theme';
import { ImagePreviewDialog } from './image-preview';

// ----------------------------------------------------------------------

const PHOTO_GROUPS: { type: TicketPhoto['type']; label: string; emptyText: string }[] = [
  { type: 'reporter_photo', label: 'ก่อนซ่อม', emptyText: 'ไม่มีรูปก่อนซ่อม' },
  { type: 'closing_photo', label: 'หลังซ่อม', emptyText: 'ยังไม่มีรูปหลังซ่อม' },
];

/** The reporter's photos next to the technician's, so the two can be compared. */
export function TicketPhotos({ photos = [] }: { photos?: TicketPhoto[] }) {
  const [previewId, setPreviewId] = useState<string | null>(null);

  const groups = PHOTO_GROUPS.map((group) => ({
    ...group,
    photos: photos.filter((photo) => photo.type === group.type),
  }));
  // Previous / next goes through the photos in the order they are shown.
  const previewItems = groups.flatMap((group) =>
    group.photos.map((photo, index) => ({
      photo,
      title: `รูป${group.label} ${index + 1}/${group.photos.length}`,
    }))
  );
  const previewIndex = previewItems.findIndex((item) => item.photo.id === previewId);
  const preview = previewItems[previewIndex];
  const hasMultiple = previewItems.length > 1;
  const movePreview = (delta: number) => {
    const next = (previewIndex + delta + previewItems.length) % previewItems.length;
    setPreviewId(previewItems[next].photo.id);
  };

  return (
    <>
      <Grid container spacing={1.75}>
        {groups.map((group) => (
          <Grid key={group.type} size={{ xs: 12, sm: 6 }}>
            <Box
              sx={{
                height: '100%',
                p: 1.75,
                borderRadius: '12px',
                bgcolor: '#ffffff',
                border: `1px solid ${MC_COLORS.cardBorder}`,
              }}
            >
              <Typography sx={{ fontSize: 13.5, fontWeight: 700, mb: 1.25 }}>
                {group.label}
                {group.photos.length > 0 ? ` · ${group.photos.length} รูป` : ''}
              </Typography>

              {group.photos.length === 0 ? (
                <Box
                  sx={{
                    height: 180,
                    px: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '8px',
                    bgcolor: MC_COLORS.neutralSoft,
                    fontSize: 13,
                    color: MC_COLORS.textSecondary,
                  }}
                >
                  {group.emptyText}
                </Box>
              ) : (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns:
                      group.photos.length > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
                    gap: 1,
                  }}
                >
                  {group.photos.map((photo, index) => (
                    <Box
                      key={photo.id}
                      component="button"
                      type="button"
                      aria-label={`ดูรูป${group.label}ที่ ${index + 1}`}
                      onClick={() => setPreviewId(photo.id)}
                      sx={{
                        p: 0,
                        width: '100%',
                        height: group.photos.length > 1 ? 120 : 180,
                        display: 'block',
                        overflow: 'hidden',
                        cursor: 'zoom-in',
                        borderRadius: '8px',
                        bgcolor: MC_COLORS.neutralSoft,
                        border: `1px solid ${MC_COLORS.cardBorder}`,
                      }}
                    >
                      <Box
                        component="img"
                        src={photo.url}
                        alt={`รูป${group.label}ที่ ${index + 1}`}
                        loading="lazy"
                        sx={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          </Grid>
        ))}
      </Grid>

      <ImagePreviewDialog
        target={preview ? { kind: 'url', url: preview.photo.url, title: preview.title } : null}
        onClose={() => setPreviewId(null)}
        onPrev={hasMultiple ? () => movePreview(-1) : undefined}
        onNext={hasMultiple ? () => movePreview(1) : undefined}
      />
    </>
  );
}
