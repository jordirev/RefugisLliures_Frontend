import { alpha, palette } from './palette';

const ink = (opacity: number) => alpha(palette.ink, opacity);

export const shadows = {
  none: 'none',
  low: `0px 1px 2px ${ink(0.07)}, 0px 2px 8px ${ink(0.07)}`,
  high: `0px 1px 2px ${ink(0.08)}, 0px 8px 24px ${ink(0.14)}`,
  sheet: `0px -8px 30px ${ink(0.18)}`,
  marker: `0px 2px 6px ${ink(0.28)}`,
  pin: `0px 3px 10px ${ink(0.4)}`,
} as const;
