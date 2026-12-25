'use client';

import type { Theme, SxProps } from '@mui/material/styles';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

export type ImagePreviewTarget =
  | { kind: 'file'; file: File; title?: string }
  | { kind: 'url'; url: string; title?: string };

export function useObjectUrl(file: File | null | undefined) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (!file) {
      setUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return url;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileImage({
  file,
  alt,
  className,
  sx,
}: {
  file: File;
  alt: string;
  className?: string;
  sx?: SxProps<Theme>;
}) {
  const src = useObjectUrl(file);
  if (!src) return null;

  return <Box component="img" src={src} alt={alt} className={className} sx={sx} />;
}

function PreviewImage({ target }: { target: ImagePreviewTarget }) {
  const objectUrl = useObjectUrl(target.kind === 'file' ? target.file : null);
  const src = target.kind === 'file' ? objectUrl : target.url;
  if (!src) return null;

  return (
    <Box
      component="img"
      src={src}
      alt={target.title || 'ตัวอย่างรูปภาพ'}
      sx={{
        display: 'block',
        maxWidth: '100%',
        maxHeight: { xs: '70vh', sm: '78vh' },
        width: 'auto',
        height: 'auto',
        objectFit: 'contain',
      }}
    />
  );
}

export function ImagePreviewDialog({
  target,
  onClose,
  onPrev,
  onNext,
  positionLabel,
}: {
  target: ImagePreviewTarget | null;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  positionLabel?: string;
}) {
  const title = target?.title ?? (target?.kind === 'file' ? target.file.name : '');
  const arrowSx = {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    zIndex: 2,
    width: { xs: 40, sm: 44 },
    height: { xs: 40, sm: 44 },
    color: '#fff',
    bgcolor: 'rgba(0, 0, 0, 0.45)',
    touchAction: 'manipulation',
    '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.68)' },
  } as const;

  return (
    <Dialog
      open={Boolean(target)}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          bgcolor: '#0c1511',
          color: '#fff',
          borderRadius: '16px',
          overflow: 'hidden',
          m: { xs: 1.5, sm: 2 },
        },
      }}
    >
      {target && (
        <Box sx={{ position: 'relative' }}>
          <IconButton
            onClick={onClose}
            aria-label="ปิดตัวอย่างรูปภาพ"
            sx={{
              position: 'absolute',
              top: 8,
              right: 8,
              zIndex: 2,
              color: '#fff',
              bgcolor: 'rgba(0, 0, 0, 0.45)',
              '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.68)' },
            }}
          >
            <Iconify icon="mingcute:close-line" width={20} />
          </IconButton>
          <Box
            sx={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: '#07100b',
              minHeight: { xs: 200, sm: 280 },
              p: { xs: 1.5, sm: 2 },
            }}
          >
            <PreviewImage target={target} />
            {onPrev && (
              <IconButton
                onClick={onPrev}
                aria-label="รูปก่อนหน้า"
                sx={{ ...arrowSx, left: { xs: 6, sm: 12 } }}
              >
                <Iconify icon="eva:arrow-ios-back-fill" width={26} />
              </IconButton>
            )}
            {onNext && (
              <IconButton
                onClick={onNext}
                aria-label="รูปถัดไป"
                sx={{ ...arrowSx, right: { xs: 6, sm: 12 } }}
              >
                <Iconify icon="eva:arrow-ios-forward-fill" width={26} />
              </IconButton>
            )}
          </Box>
          {(title || positionLabel) && (
            <Box
              sx={{
                px: 2.25,
                py: 1.5,
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                {title && (
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 700, wordBreak: 'break-word', color: '#fff' }}
                  >
                    {title}
                  </Typography>
                )}
                {target.kind === 'file' && (
                  <Typography
                    variant="caption"
                    sx={{ display: 'block', mt: 0.25, color: 'rgba(255, 255, 255, 0.65)' }}
                  >
                    {formatFileSize(target.file.size)}
                  </Typography>
                )}
              </Box>
              {positionLabel && (
                <Typography
                  variant="caption"
                  sx={{ color: 'rgba(255, 255, 255, 0.7)', fontWeight: 700, whiteSpace: 'nowrap' }}
                >
                  {positionLabel}
                </Typography>
              )}
            </Box>
          )}
        </Box>
      )}
    </Dialog>
  );
}
