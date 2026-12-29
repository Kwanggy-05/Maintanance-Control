'use client';

import type { Theme, SxProps } from '@mui/material/styles';

import { useState } from 'react';

import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS } from '../theme';
import { FileImage, ImagePreviewDialog } from './image-preview';

// ----------------------------------------------------------------------

export function PhotoAttachmentGrid({
  files,
  onRemove,
  removeAriaLabel = 'ลบรูป',
  sx,
}: {
  files: File[];
  onRemove?: (index: number) => void;
  removeAriaLabel?: string;
  sx?: SxProps<Theme>;
}) {
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  if (files.length === 0) return null;

  const hasMultiple = files.length > 1;
  const previewFile = previewIndex !== null ? files[previewIndex] : undefined;
  const movePreview = (delta: number) => {
    setPreviewIndex((current) =>
      current === null ? null : (current + delta + files.length) % files.length
    );
  };

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))',
          gap: 1.25,
          ...sx,
        }}
      >
        {files.map((file, index) => (
          <Box
            key={`${file.name}-${index}`}
            sx={{
              position: 'relative',
              aspectRatio: '1 / 1',
              borderRadius: '12px',
              overflow: 'hidden',
              border: `1px solid ${MC_COLORS.cardBorder}`,
              bgcolor: MC_COLORS.neutralSoft,
            }}
          >
            <Box
              component="button"
              type="button"
              title={file.name}
              aria-label={`ดูตัวอย่างรูปที่ ${index + 1}`}
              onClick={() => setPreviewIndex(index)}
              sx={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                p: 0,
                border: 0,
                bgcolor: 'transparent',
                cursor: 'zoom-in',
                display: 'block',
              }}
            >
              <FileImage
                file={file}
                alt={file.name}
                sx={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                  transition: 'transform 0.2s ease',
                  '&:hover': { transform: 'scale(1.04)' },
                }}
              />
            </Box>
            {onRemove && (
              <IconButton
                size="small"
                onClick={() => onRemove(index)}
                aria-label={removeAriaLabel}
                sx={{
                  position: 'absolute',
                  top: 4,
                  right: 4,
                  zIndex: 2,
                  width: 22,
                  height: 22,
                  color: '#fff',
                  bgcolor: 'rgba(5, 30, 18, 0.6)',
                  '&:hover': { bgcolor: 'rgba(5, 30, 18, 0.82)' },
                }}
              >
                <Iconify icon="mingcute:close-line" width={12} />
              </IconButton>
            )}
          </Box>
        ))}
      </Box>
      <ImagePreviewDialog
        target={
          previewFile ? { kind: 'file', file: previewFile, title: previewFile.name } : null
        }
        onClose={() => setPreviewIndex(null)}
        onPrev={hasMultiple ? () => movePreview(-1) : undefined}
        onNext={hasMultiple ? () => movePreview(1) : undefined}
        positionLabel={
          hasMultiple && previewIndex !== null ? `${previewIndex + 1} / ${files.length}` : undefined
        }
      />
    </>
  );
}
