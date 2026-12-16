// ----------------------------------------------------------------------

export const SERVICE_COLORS = {
  headerBg: '#07381e',
  greenDarkest: '#062f18',
  greenDark: '#0a3d1f',
  greenPrimary: '#0d6743',
  greenHover: '#0a5738',
  greenText: '#0f5a37',
  greenLabel: '#16231b',
  greenBanner: 'linear-gradient(105deg, #115742 0%, #0f4b39 35%, #0c3e2b 68%, #0b3a22 100%)',
  greenSoft: '#eaf3ed',
  greenTile: '#e7f1e9',
  pageBg: '#f2f5ef',
  cardBg: '#ffffff',
  cardBorder: '#e3ebe5',
  inputBg: '#f8faf8',
  inputBorder: '#dce6df',
  divider: '#e5ede7',
  textPrimary: '#16231b',
  textSecondary: '#5f7468',
  textMuted: '#8a9c91',
  yellow: '#fdb515',
  yellowHover: '#f0a800',
  yellowSoft: '#fff4d4',
  yellowRing: '#fee5ad',
  missing: '#b42318',
  chipBg: '#fbfcfb',
  chipBorder: '#d7e3da',
  selectedBg: '#e0eee3',
  scrollbarTrack: '#c3c8ce',
  scrollbarThumb: '#8c949c',
} as const;

export const SERVICE_FONT =
  "'IBM Plex Sans Thai', 'Noto Sans Thai', 'Leelawadee UI', 'Tahoma', sans-serif";

export const serviceFieldLabelSx = {
  display: 'block',
  fontSize: 13,
  fontWeight: 700,
  color: SERVICE_COLORS.greenLabel,
  lineHeight: 1.4,
  mb: '6px',
} as const;

export const serviceInputSx = {
  width: '100%',
  height: 46,
  px: '14px',
  borderRadius: '10px',
  border: `1px solid ${SERVICE_COLORS.inputBorder}`,
  bgcolor: SERVICE_COLORS.inputBg,
  fontSize: 13,
  color: SERVICE_COLORS.textPrimary,
  fontFamily: 'inherit',
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s, box-shadow 0.15s, background-color 0.15s',
  '&::placeholder': {
    color: SERVICE_COLORS.textMuted,
    opacity: 1,
  },
  '&:focus': {
    borderColor: SERVICE_COLORS.yellow,
    bgcolor: '#ffffff',
    boxShadow: `0 0 0 1px ${SERVICE_COLORS.yellow}, 0 0 0 4px ${SERVICE_COLORS.yellowRing}`,
  },
} as const;

export const servicePrimaryButtonSx = {
  height: 52,
  width: '100%',
  border: 0,
  borderRadius: '12px',
  bgcolor: SERVICE_COLORS.yellow,
  color: '#12241a',
  fontSize: 15,
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  textDecoration: 'none',
  transition: 'background-color 0.15s',
  '&:hover': {
    bgcolor: SERVICE_COLORS.yellowHover,
  },
} as const;
