'use client';

import s from './mobile-ui.module.css';

import type { ReactNode } from 'react';
import type { IconifyProps } from 'src/components/iconify';

import Box from '@mui/material/Box';

import { Iconify } from 'src/components/iconify';

import { type TicketStatus, TICKET_STATUS_META } from '../theme';

// ----------------------------------------------------------------------

export { default as s } from './mobile-ui.module.css';

export function MobilePageHead({
  title,
  subtitle,
  flags,
}: {
  title: string;
  subtitle?: string;
  flags?: ReactNode;
}) {
  return (
    <div className={s.pageHead}>
      <h1 className={s.pageTitle}>{title}</h1>
      {subtitle ? <p className={s.pageSub}>{subtitle}</p> : null}
      {flags ? <div className={s.headFlags}>{flags}</div> : null}
    </div>
  );
}

export function MobileFlag({
  icon,
  children,
  tone = 'neutral',
}: {
  icon?: IconifyProps['icon'];
  children: ReactNode;
  tone?: 'neutral' | 'green' | 'yellow';
}) {
  const toneClass = tone === 'green' ? s.flagGreen : tone === 'yellow' ? s.flagYellow : undefined;
  return (
    <span className={`${s.flag} ${toneClass ?? ''}`}>
      {icon ? <Iconify icon={icon} width={13} /> : null}
      {children}
    </span>
  );
}

export function MobileStatusPill({ status, label }: { status: TicketStatus; label?: string }) {
  const meta = TICKET_STATUS_META[status];
  return (
    <span
      className={s.pill}
      style={{
        background: meta.bgColor,
        borderColor: meta.borderColor,
        color: meta.textColor,
      }}
    >
      <span className={s.pillDot} style={{ background: meta.dotColor }} />
      {label ?? meta.label}
    </span>
  );
}

export function MobileSheet({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) return null;
  return (
    <Box
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: (theme) => theme.zIndex.modal + 5,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
      }}
    >
      <Box
        component="button"
        type="button"
        aria-label="ปิดหน้าต่าง"
        onClick={onClose}
        sx={{
          position: 'absolute',
          inset: 0,
          border: 0,
          p: 0,
          cursor: 'pointer',
          background: 'rgba(3, 25, 14, 0.55)',
          backdropFilter: 'blur(2px)',
        }}
      />
      <Box
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={s.sheet}
        sx={{
          position: 'relative',
          width: '100%',
          maxHeight: '86vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          bgcolor: '#fff',
          borderRadius: '24px 24px 0 0',
          boxShadow: '0 -18px 48px rgba(3, 25, 14, 0.26)',
        }}
      >
        <div className={s.sheetHandle} />
        <div className={s.sheetHead}>
          <div>
            <h3 className={s.sheetTitle}>{title}</h3>
            {subtitle ? <p className={s.sheetSub}>{subtitle}</p> : null}
          </div>
          <button type="button" className={s.sheetClose} onClick={onClose} aria-label="ปิด">
            <Iconify icon="mingcute:close-line" width={17} />
          </button>
        </div>
        <div className={s.sheetBody}>{children}</div>
        {footer ? <div className={s.sheetFoot}>{footer}</div> : null}
      </Box>
    </Box>
  );
}
