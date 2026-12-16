import type { ReactNode } from 'react';

// ----------------------------------------------------------------------

type IconProps = {
  size?: number;
  color?: string;
};

// ----------------------------------------------------------------------

export function ClockIcon({ size = 16, color = 'currentColor' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" />
      <path d="M12 7v5l3.2 1.9" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CameraIcon({ size = 22, color = 'currentColor' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13.2" r="3.2" stroke={color} strokeWidth="1.8" />
    </svg>
  );
}

export function ImageIcon({ size = 22, color = 'currentColor' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" stroke={color} strokeWidth="1.8" />
      <circle cx="8.5" cy="9.5" r="1.4" fill={color} />
      <path
        d="m21 15-4.8-4.8L6 20"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SearchIcon({ size = 18, color = 'currentColor' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="7" stroke={color} strokeWidth="2" />
      <path d="m16.5 16.5 4.5 4.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 16, color = 'currentColor' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m6 9 6 6 6-6"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowLeftIcon({ size = 16, color = 'currentColor' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M19 12H5m6 6-6-6 6-6"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CheckIcon({ size = 16, color = 'currentColor' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m5 12.5 4.5 4.5L19 7.5"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ----------------------------------------------------------------------
// Sidebar icons (matched to the reference sidebar screenshots)

function SidebarIconBase({ size = 17, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      {children}
    </svg>
  );
}

export function SidebarTrackingIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      {[1.9, 8.9, 15.9].map((y) => (
        <g key={y} fill={color}>
          <rect x="1.5" y={y} width="7" height="2.3" rx="1.15" />
          <rect x="11.5" y={y} width="7" height="2.3" rx="1.15" />
        </g>
      ))}
    </SidebarIconBase>
  );
}

export function SidebarWrenchIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <path
        d="M4.9 8.5 L15.2 11.5"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M10.05 8.1 L10.25 11.9"
        stroke={color}
        strokeWidth="1.85"
        strokeLinecap="round"
      />
    </SidebarIconBase>
  );
}

export function SidebarGridIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <rect x="1.5" y="2" width="17" height="16" rx="0.3" stroke={color} strokeWidth="1.55" />
      <path
        d="M5.75 2V18 M10 2V18 M14.25 2V18 M1.5 6H18.5 M1.5 10H18.5 M1.5 14H18.5"
        stroke={color}
        strokeWidth="1.4"
      />
    </SidebarIconBase>
  );
}

export function SidebarCheckIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <path
        d="M3.2 11.7 L7.8 17.1 L16.7 2.4"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SidebarIconBase>
  );
}

export function SidebarReportIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <g stroke={color} strokeWidth="1.6">
        <rect x="2.6" y="2.6" width="14.8" height="14.8" rx="1.1" />
        <path d="M10 2.6V17.4" />
      </g>
    </SidebarIconBase>
  );
}

export function SidebarHistoryIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <g stroke={color} strokeWidth="1.55">
        <circle cx="10" cy="10" r="7.25" />
        <path d="M10 10H2.75 M10 10V2.75" strokeLinecap="butt" />
      </g>
    </SidebarIconBase>
  );
}

export function SidebarTvIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <rect x="2.5" y="2.5" width="15" height="15" rx="0.6" stroke={color} strokeWidth="1.6" />
      <rect x="6.5" y="6.5" width="7" height="7" rx="0.3" fill={color} />
    </SidebarIconBase>
  );
}

export function SidebarMaterialIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <rect x="2.6" y="2.6" width="14.8" height="14.8" rx="0.6" stroke={color} strokeWidth="1.55" />
      <path
        d="M2.6 6.3H17.4 M2.6 10H17.4 M2.6 13.7H17.4"
        stroke={color}
        strokeWidth="1.4"
      />
    </SidebarIconBase>
  );
}

export function SidebarSwapIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <path
        d="M2.2 6H17.8 M12.8 2.5 L17.8 6 L12.8 9.5 M2.2 14H17.8 M7.2 10.5 L2.2 14 L7.2 17.5"
        stroke={color}
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SidebarIconBase>
  );
}

export function SidebarDiamondIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <path
        d="M10 2.6 L17.8 10 L10 17.4 L2.2 10 Z"
        stroke={color}
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
    </SidebarIconBase>
  );
}

export function SidebarPawnIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <g stroke={color} strokeLinejoin="round" strokeLinecap="round">
        <circle cx="10" cy="4.0" r="2.05" strokeWidth="1.3" />
        <rect x="6.55" y="6.05" width="5.9" height="1.9" rx="0.95" strokeWidth="1.25" />
        <path d="M8.95 7.9V12.2 M11.05 7.9V12.2" strokeWidth="1.3" />
        <path
          d="M8.95 12.1 L6.9 14.3 M11.05 12.1 L13.1 14.3 M6.9 14.3H13.1 M6.9 14.3V16.0 M13.1 14.3V16.0"
          strokeWidth="1.3"
        />
        <rect x="5.05" y="16.05" width="9.9" height="1.9" rx="0.7" strokeWidth="1.25" />
      </g>
    </SidebarIconBase>
  );
}

const GEAR_PATH =
  'M8.31 3.21 L8.31 0.86 A9.3 9.3 0 0 1 11.69 0.86 L11.69 3.21 A7 7 0 0 1 13.61 4 L15.27 2.34 A9.3 9.3 0 0 1 17.66 4.73 L16 6.39 A7 7 0 0 1 16.79 8.31 L19.14 8.31 A9.3 9.3 0 0 1 19.14 11.69 L16.79 11.69 A7 7 0 0 1 16 13.61 L17.66 15.27 A9.3 9.3 0 0 1 15.27 17.66 L13.61 16 A7 7 0 0 1 11.69 16.79 L11.69 19.14 A9.3 9.3 0 0 1 8.31 19.14 L8.31 16.79 A7 7 0 0 1 6.39 16 L4.73 17.66 A9.3 9.3 0 0 1 2.34 15.27 L4 13.61 A7 7 0 0 1 3.21 11.69 L0.86 11.69 A9.3 9.3 0 0 1 0.86 8.31 L3.21 8.31 A7 7 0 0 1 4 6.39 L2.34 4.73 A9.3 9.3 0 0 1 4.73 2.34 L6.39 4 A7 7 0 0 1 8.31 3.21 Z M10 10 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z';

export function SidebarSettingsIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <path d={GEAR_PATH} fill={color} fillRule="evenodd" />
      <circle cx="10" cy="10" r="2.05" fill={color} />
    </SidebarIconBase>
  );
}

export function SidebarBackupIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <path
        d="M7.75 2.25 H12.25 V12.75 H15.25 L10 17.6 L4.75 12.75 H7.75 Z"
        stroke={color}
        strokeWidth="1.55"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </SidebarIconBase>
  );
}

export function SidebarAddIcon({ size = 17, color = 'currentColor' }: IconProps) {
  return (
    <SidebarIconBase size={size}>
      <path
        d="M4.8 10H15.2 M10 4.8V15.2"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </SidebarIconBase>
  );
}
