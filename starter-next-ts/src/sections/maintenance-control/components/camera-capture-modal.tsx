'use client';

import { useRef, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DialogContent from '@mui/material/DialogContent';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS, mcDarkBtnSx, mcOutlinedBtnSx } from '../theme';

// ----------------------------------------------------------------------

type CameraCaptureModalProps = {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
};

type FacingMode = 'environment' | 'user';

export function cameraErrorMessage(err: unknown) {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'ไม่ได้รับอนุญาตให้ใช้กล้อง กรุณาอนุญาตการเข้าถึงกล้องในการตั้งค่าเบราว์เซอร์';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'ไม่พบกล้องบนอุปกรณ์นี้';
  }
  if (name === 'NotReadableError') {
    return 'ไม่สามารถใช้งานกล้องได้ กล้องอาจถูกใช้งานโดยแอปอื่น';
  }
  return 'ไม่สามารถเปิดกล้องได้';
}

export function CameraCaptureModal({ open, onClose, onCapture }: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<FacingMode>('environment');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;
    setReady(false);
    setError(null);

    const stopStream = () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง (ต้องใช้งานผ่าน HTTPS)');
    } else {
      navigator.mediaDevices
        .getUserMedia({
          audio: false,
          video: { facingMode: { ideal: facingMode } },
        })
        .then((stream) => {
          if (cancelled) {
            stream.getTracks().forEach((track) => track.stop());
            return;
          }
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => undefined);
          }
          setReady(true);
        })
        .catch((err) => {
          if (!cancelled) setError(cameraErrorMessage(err));
        });
    }

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facingMode]);

  useEffect(() => {
    if (open) setFacingMode('environment');
  }, [open]);

  const handleSwitchCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || capturing || !ready || video.videoWidth === 0) return;

    setCapturing(true);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCapturing(false);
      setError('ไม่สามารถบันทึกภาพได้');
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        setCapturing(false);
        if (!blob) {
          setError('ไม่สามารถบันทึกภาพได้');
          return;
        }
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        onCapture(file);
        onClose();
      },
      'image/jpeg',
      0.9
    );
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
          bgcolor: '#ffffff',
        },
      }}
    >
      <Box
        sx={{
          px: 2.5,
          pt: 2.25,
          pb: 1.5,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
            กล้องถ่ายรูป
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            {facingMode === 'environment' ? 'กล้องหลัง' : 'กล้องหน้า'}
          </Typography>
        </Box>
        <IconButton
          onClick={onClose}
          aria-label="ปิด"
          sx={{
            width: 36,
            height: 36,
            bgcolor: MC_COLORS.greenSoft,
            color: MC_COLORS.textPrimary,
            '&:hover': { bgcolor: MC_COLORS.greenBorder },
          }}
        >
          <Iconify icon="mingcute:close-line" width={20} />
        </IconButton>
      </Box>

      <DialogContent sx={{ px: 2.5, pt: 0, pb: 2 }}>
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            aspectRatio: '4 / 3',
            borderRadius: '12px',
            overflow: 'hidden',
            bgcolor: '#0b1411',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Box
            component="video"
            ref={videoRef}
            autoPlay
            playsInline
            muted
            sx={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: ready && !error ? 'block' : 'none',
            }}
          />
          {!ready && !error && (
            <Typography variant="body2" sx={{ color: '#ffffff', opacity: 0.8 }}>
              กำลังเปิดกล้อง...
            </Typography>
          )}
          {error && (
            <Typography
              variant="body2"
              sx={{ color: '#ffffff', opacity: 0.9, px: 3, textAlign: 'center' }}
            >
              {error}
            </Typography>
          )}
        </Box>

        <Box sx={{ display: 'flex', gap: 1.25, mt: 1.75 }}>
          <Button
            variant="outlined"
            onClick={handleSwitchCamera}
            disabled={!ready}
            startIcon={<Iconify icon="solar:restart-bold" width={18} />}
            sx={{ ...mcOutlinedBtnSx, flex: 1, py: 1.25 }}
          >
            สลับกล้อง
          </Button>
          <Button
            variant="contained"
            onClick={handleCapture}
            disabled={!ready || capturing}
            startIcon={
              <Box
                component="span"
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: '#ffffff',
                  display: 'inline-block',
                }}
              />
            }
            sx={{ ...mcDarkBtnSx, flex: 1, py: 1.25 }}
          >
            ถ่ายและแนบรูป
          </Button>
        </Box>

        <Typography
          variant="caption"
          sx={{ display: 'block', textAlign: 'center', color: MC_COLORS.textMuted, mt: 1.25 }}
        >
          ภาพจะถูกแนบเข้าฟอร์มอัตโนมัติหลังจากการถ่าย
        </Typography>
      </DialogContent>
    </Dialog>
  );
}
