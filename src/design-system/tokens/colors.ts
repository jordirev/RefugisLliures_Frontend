import { alpha, hsv, palette, type Hsv } from './palette';

/** Colors pel seu paper a la interfície. Els components només fan servir aquests noms. */
export const colors = {
  text: palette.ink,
  textSoft: palette.inkSoft,
  textOnBrand: palette.white,
  textOnBrandSoft: palette.onPineSoft,
  accent: palette.refuge,
  accentText: palette.refugeText,
  accentOnDark: palette.mint,
  brandDark: palette.pine,
  background: palette.background,
  surface: palette.white,
  surfaceAccent: palette.mist,
  /** Superfície translúcida sobre el mapa. */
  material: alpha(palette.white, 0.92),
  attribution: alpha(palette.white, 0.84),
  line: palette.line,
  border: palette.border,
  track: palette.track,
  segment: palette.segment,
  skeleton: palette.skeleton,
  iconFill: palette.iconFill,
  danger: palette.red,
  dangerSoft: palette.redSoft,
  warning: palette.amber,
  warningSoft: palette.amberSoft,
  strike: palette.strike,
  photoBackground: palette.photo,
  scrim: alpha(palette.ink, 0.78),
  onDarkControl: alpha(palette.white, 0.14),
  heatLow: palette.heatLow,
  heatHigh: palette.heatHigh,
  pending: palette.pending,
  transparent: 'transparent',
} as const;

export type RefugeKind = 'open' | 'shepherd' | 'emergency' | 'closed' | 'orri';
export type ConditionLevel = 0 | 1 | 2 | 3;

const tone = (ground: Hsv, text: Hsv) => ({ ground: hsv(ground), text: hsv(text) });

/** Un to per tipus de refugi, amb força semblant perquè cap no cridi més que un altre. */
export const kindColors: Record<RefugeKind, { ground: string; text: string }> = {
  open: tone([150, 12, 93], [155, 70, 30]),
  shepherd: tone([200, 12, 94], [200, 60, 38]),
  emergency: tone([46, 18, 96], [44, 80, 36]),
  closed: tone([160, 3, 89], [160, 12, 33]),
  orri: tone([265, 9, 95], [265, 40, 46]),
};

const CONDITION_HSV: readonly Hsv[] = [
  [8, 70, 70],
  [36, 88, 64],
  [95, 55, 48],
  [160, 78, 44],
];

/** Estat del refugi, de vermell a verd: 0 pobre, 1 correcte, 2 bé, 3 excel·lent. */
export const conditionColors = CONDITION_HSV.map(([h, s, v]) => ({
  solid: hsv([h, s, v]),
  ground: hsv([h, 9, 95]),
  text: hsv([h, Math.min(s + 8, 100), 38]),
}));

const AVATAR_HSV: readonly Hsv[] = [
  [150, 12, 89],
  [170, 16, 78],
  [160, 22, 84],
  [155, 8, 82],
  [165, 24, 74],
];
export const avatarColors = AVATAR_HSV.map(hsv);
