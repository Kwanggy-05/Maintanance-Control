'use client';

import type { IScannerControls } from '@zxing/browser';

import { useRef, useState, useEffect, useEffectEvent } from 'react';

import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { MC_COLORS } from '../theme';
import { cameraErrorMessage } from './camera-capture-modal';

// ----------------------------------------------------------------------

/** Opens the camera, reads one barcode or QR code, then closes. */
export function BarcodeScanButton({ onScan }: { onScan: (code: string) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton
        aria-label="สแกนบาร์โค้ดด้วยกล้อง"
        onClick={() => setOpen(true)}
        sx={{
          width: 48,
          flexShrink: 0,
          borderRadius: '12px',
          color: '#ffffff',
          bgcolor: MC_COLORS.greenPrimary,
          '&:hover': { bgcolor: MC_COLORS.greenHover },
        }}
      >
        <Iconify icon="mc:scan" />
      </IconButton>

      <Dialog
        fullWidth
        maxWidth="xs"
        open={open}
        onClose={() => setOpen(false)}
        slotProps={{ paper: { 'aria-label': 'สแกนบาร์โค้ด', sx: { m: 2, borderRadius: '20px' } } }}
      >
        <Box sx={{ pl: 2, pr: 1, py: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h6" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
            สแกนบาร์โค้ด
          </Typography>
          <IconButton aria-label="ปิด" onClick={() => setOpen(false)} sx={{ width: 44, height: 44 }}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </Box>
        <ScannerView
          onScan={(code) => {
            setOpen(false);
            onScan(code);
          }}
        />
      </Dialog>
    </>
  );
}

// ----------------------------------------------------------------------

function ScannerView({ onScan }: { onScan: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const handleScan = useEffectEvent(onScan);

  useEffect(() => {
    let stopped = false;
    let controls: IScannerControls | undefined;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง (ต้องใช้งานผ่าน HTTPS)');
        return;
      }
      try {
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
          import('@zxing/browser'),
          import('@zxing/library'),
        ]);
        if (stopped || !videoRef.current) return;

        const reader = new BrowserMultiFormatReader(
          new Map<number, unknown>([
            [
              DecodeHintType.POSSIBLE_FORMATS,
              [
                BarcodeFormat.CODE_128,
                BarcodeFormat.CODE_39,
                BarcodeFormat.EAN_13,
                BarcodeFormat.EAN_8,
                BarcodeFormat.UPC_A,
                BarcodeFormat.QR_CODE,
              ],
            ],
            [DecodeHintType.TRY_HARDER, true],
          ]),
          { delayBetweenScanAttempts: 150 }
        );
        const started = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } },
          videoRef.current,
          (result, _error, active) => {
            const code = result?.getText().trim();
            if (stopped || !code) return;
            stopped = true;
            active.stop();
            handleScan(code);
          }
        );
        controls = started;
        // Closed while the camera was still starting
        if (stopped) started.stop();
      } catch (err) {
        if (!stopped) setError(cameraErrorMessage(err));
      }
    };
    void start();

    return () => {
      stopped = true;
      controls?.stop();
    };
  }, []);

  return (
    <Box sx={{ px: 2, pb: 2 }}>
      <Box
        sx={{
          height: 300,
          display: 'flex',
          overflow: 'hidden',
          position: 'relative',
          alignItems: 'center',
          borderRadius: '14px',
          justifyContent: 'center',
          bgcolor: '#0b1f17',
        }}
      >
        {error ? (
          <Typography role="alert" sx={{ p: 3, fontSize: 14, textAlign: 'center', color: '#ffffff' }}>
            {error}
          </Typography>
        ) : (
          <>
            <Box
              component="video"
              ref={videoRef}
              muted
              playsInline
              sx={{ width: 1, height: 1, objectFit: 'cover' }}
            />
            <Box
              aria-hidden
              sx={{
                left: '8%',
                right: '8%',
                top: '30%',
                bottom: '30%',
                position: 'absolute',
                borderRadius: '12px',
                border: `3px solid ${MC_COLORS.yellowPrimary}`,
              }}
            />
          </>
        )}
      </Box>
      <Typography sx={{ mt: 1.25, fontSize: 13, textAlign: 'center', color: MC_COLORS.textSecondary }}>
        {error ? 'ปิดหน้าต่างนี้แล้วพิมพ์รหัสแทนได้' : 'ส่องบาร์โค้ดให้อยู่ในกรอบ ระบบจะอ่านให้เอง'}
      </Typography>
    </Box>
  );
}
