import type { CSSProperties } from 'react';

// ----------------------------------------------------------------------

export const EXPORT_FONT = '"Public Sans", "Noto Sans Thai", Tahoma, sans-serif';

export const CLAMP_2: CSSProperties = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  overflowWrap: 'anywhere',
  wordBreak: 'break-word',
};

export const CLAMP_1: CSSProperties = {
  display: '-webkit-box',
  WebkitLineClamp: 1,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  overflowWrap: 'anywhere',
  wordBreak: 'break-word',
};

export function ExportLogo({ height = 90 }: { height?: number }) {
  return (
    <img
      src="/logo/global-logo.png"
      alt="Global House"
      style={{ display: 'block', height, width: 'auto', flexShrink: 0 }}
    />
  );
}

export type DonutSegment = { value: number; color: string; label?: string };

export function ExportDonut({
  segments,
  size = 210,
  thickness = 34,
  trackColor = '#e9efeb',
  textColor = '#103324',
  subTextColor = '#5b6f64',
  centerLabel,
  centerSublabel,
}: {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  trackColor?: string;
  textColor?: string;
  subTextColor?: string;
  centerLabel?: string;
  centerSublabel?: string;
}) {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, seg) => sum + seg.value, 0) || 1;
  let cumulative = 0;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={trackColor} strokeWidth={thickness} />
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {segments.map((seg, idx) => {
            const fraction = seg.value / total;
            const dash = fraction * circumference;
            const offset = -cumulative;
            cumulative += dash;
            if (seg.value <= 0) return null;
            return (
              <circle
                key={`${seg.label ?? idx}`}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={thickness}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                strokeLinecap="butt"
              />
            );
          })}
        </g>
      </svg>
      {(centerLabel || centerSublabel) && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
          }}
        >
          {centerLabel && (
            <div style={{ fontWeight: 800, fontSize: size >= 260 ? 44 : 30, lineHeight: 1.05, color: textColor }}>
              {centerLabel}
            </div>
          )}
          {centerSublabel && (
            <div style={{ fontSize: size >= 260 ? 16 : 12, fontWeight: 600, color: subTextColor, marginTop: 4 }}>
              {centerSublabel}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ExecutiveSummaryBar({ text }: { text: string }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        borderRadius: 10,
        overflow: 'hidden',
        background: '#edf5f0',
        border: '1px solid #d5e5db',
      }}
    >
      <div
        style={{
          width: 236,
          background: '#0b4d2c',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 800,
          fontSize: 21,
          padding: '16px 20px',
          flexShrink: 0,
          textAlign: 'center',
        }}
      >
        Executive Summary
      </div>
      <div
        style={{
          flex: 1,
          padding: '12px 22px',
          fontSize: 16,
          lineHeight: 1.55,
          color: '#173a28',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        {text}
      </div>
    </div>
  );
}
