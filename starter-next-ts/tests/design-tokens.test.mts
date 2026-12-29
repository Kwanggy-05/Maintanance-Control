import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import { MC_COLORS } from '../src/sections/maintenance-control/theme.ts';

const root = new URL('../src/sections/maintenance-control/', import.meta.url);

// The phone stylesheet cannot import MC_COLORS, so it repeats these as CSS variables.
const CSS_VARIABLES: Record<string, keyof typeof MC_COLORS> = {
  'green-dark': 'greenDark',
  green: 'greenPrimary',
  'green-hover': 'greenHover',
  'green-mid': 'greenMid',
  'green-soft': 'greenSoft',
  'green-border': 'greenBorder',
  'green-text': 'greenText',
  yellow: 'yellowPrimary',
  'yellow-hover': 'yellowHover',
  'yellow-soft': 'yellowSoft',
  'yellow-border': 'yellowBorder',
  'yellow-text': 'yellowText',
  'purple-soft': 'purpleSoft',
  'purple-border': 'purpleBorder',
  'purple-text': 'purpleText',
  page: 'pageBg',
  card: 'cardBg',
  'card-border': 'cardBorder',
  text: 'textPrimary',
  'text-2': 'textSecondary',
  'text-3': 'textMuted',
  danger: 'danger',
  'danger-soft': 'overdueBg',
  'danger-border': 'overdueBorder',
};

test('phone CSS variables have the same colors as MC_COLORS', () => {
  const css = readFileSync(new URL('mobile/mobile-ui.module.css', root), 'utf8');
  const found = Object.fromEntries(
    [...css.matchAll(/^\s*--([\w-]+):\s*(#[0-9a-f]{6});/gim)].map((m) => [m[1], m[2]])
  );
  const expected = Object.fromEntries(
    Object.entries(CSS_VARIABLES).map(([name, token]) => [name, MC_COLORS[token]])
  );
  assert.deepEqual(found, expected);
});

// Dark screens, printed pages and exported files have palettes of their own.
const OWN_PALETTE =
  /report-export|tv-realtime|print-panel|image-preview|camera-capture|barcode-scan|signature-pad|mc-charts/;

test('screens use MC_COLORS instead of repeating its hex values', () => {
  const tokens = new Map(
    Object.entries(MC_COLORS)
      .filter(([name]) => name !== 'cardBg' && !name.startsWith('tv'))
      .map(([name, hex]) => [hex, name])
  );
  const repeated = readdirSync(root, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith('.tsx') && !OWN_PALETTE.test(file))
    .flatMap((file) =>
      [...readFileSync(new URL(file.replaceAll('\\', '/'), root), 'utf8').matchAll(/#[0-9a-f]{6}\b/gi)]
        .filter(([hex]) => tokens.has(hex.toLowerCase()))
        .map(([hex]) => `${file}: ${hex} is MC_COLORS.${tokens.get(hex.toLowerCase())}`)
    );
  assert.deepEqual(repeated, []);
});
