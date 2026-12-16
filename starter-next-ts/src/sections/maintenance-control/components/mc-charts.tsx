'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

// ----------------------------------------------------------------------

export type DonutSegment = {
  value: number;
  color: string;
  label?: string;
};

type McDonutChartProps = {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerSublabel?: string;
  trackColor?: string;
  textColor?: string;
  subTextColor?: string;
};

export function McDonutChart({
  segments,
  size = 152,
  thickness = 18,
  centerLabel,
  centerSublabel,
  trackColor = 'rgba(255,255,255,0.16)',
  textColor = '#ffffff',
  subTextColor = 'rgba(255,255,255,0.78)',
}: McDonutChartProps) {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, seg) => sum + seg.value, 0) || 1;

  let cumulativeOffset = 0;

  return (
    <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={thickness}
        />
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {segments.map((seg, idx) => {
            const fraction = seg.value / total;
            const dash = fraction * circumference;
            const offset = -cumulativeOffset;
            cumulativeOffset += dash;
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
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          {centerLabel && (
            <Typography
              sx={{
                fontWeight: 800,
                fontSize: size >= 140 ? 28 : 22,
                lineHeight: 1.05,
                color: textColor,
              }}
            >
              {centerLabel}
            </Typography>
          )}
          {centerSublabel && (
            <Typography
              sx={{
                fontSize: 11.5,
                fontWeight: 600,
                color: subTextColor,
                mt: 0.4,
              }}
            >
              {centerSublabel}
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}

// ----------------------------------------------------------------------

type TvLineChartProps = {
  labels: string[];
  seriesA: number[];
  seriesB: number[];
};

export function McTvLineChart({ labels, seriesA, seriesB }: TvLineChartProps) {
  const width = 340;
  const height = 110;
  const padX = 24;
  const padY = 16;
  const maxVal = Math.max(...seriesA, ...seriesB, 4);

  const getX = (i: number) =>
    padX + (i * (width - padX * 2)) / Math.max(labels.length - 1, 1);
  const getY = (val: number) =>
    height - padY - (val / maxVal) * (height - padY * 2);

  const pathA = seriesA
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(v)}`)
    .join(' ');
  const pathB = seriesB
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(v)}`)
    .join(' ');

  return (
    <Box sx={{ width: '100%' }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 96 }}>
        {[0, 0.5, 1].map((t) => {
          const y = height - padY - t * (height - padY * 2);
          return (
            <line
              key={t}
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="3 3"
            />
          );
        })}
        <path d={pathB} fill="none" stroke="#4ade80" strokeWidth={2} />
        <path d={pathA} fill="none" stroke="#60a5fa" strokeWidth={2.2} />
        {seriesA.map((v, i) => (
          <circle
            key={`a-${i}`}
            cx={getX(i)}
            cy={getY(v)}
            r={3.2}
            fill="#0b1411"
            stroke="#60a5fa"
            strokeWidth={2}
          />
        ))}
        {seriesB.map((v, i) => (
          <circle
            key={`b-${i}`}
            cx={getX(i)}
            cy={getY(v)}
            r={2.8}
            fill="#4ade80"
          />
        ))}
      </svg>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
        {labels.map((label, i) => (
          <Box key={label} sx={{ textAlign: 'center' }}>
            <Typography sx={{ fontSize: 9.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.2 }}>
              {label}
            </Typography>
            <Typography sx={{ fontSize: 9.5, fontWeight: 700, color: '#60a5fa' }}>
              {seriesA[i]}
              <Box component="span" sx={{ color: 'rgba(255,255,255,0.35)' }}>
                /
              </Box>
              <Box component="span" sx={{ color: '#4ade80' }}>
                {seriesB[i]}
              </Box>
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
