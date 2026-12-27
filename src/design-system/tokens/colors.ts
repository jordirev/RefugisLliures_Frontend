import { alpha, hsv, night, palette, type Hsv } from './palette';

export type Scheme = 'light' | 'dark';
export type RefugeKind = 'open' | 'shepherd' | 'emergency' | 'closed' | 'orri';
export type ConditionLevel = 0 | 1 | 2 | 3;
export type DangerLevel = 1 | 2 | 3 | 4 | 5;

const tone = (ground: Hsv, text: Hsv) => ({ ground: hsv(ground), text: hsv(text) });
const CONDITION_HUES: readonly { hue: number; day: [number, number]; night: [number, number] }[] = [
  { hue: 8, day: [70, 70], night: [58, 88] },
  { hue: 36, day: [88, 64], night: [66, 86] },
  { hue: 95, day: [55, 48], night: [42, 74] },
  { hue: 160, day: [78, 44], night: [55, 72] },
];
const AVATAR_HSV: readonly Hsv[] = [
  [150, 12, 89],
  [170, 16, 78],
  [160, 22, 84],
  [155, 8, 82],
  [165, 24, 74],
];

/** Colors pel seu paper a la interfície. Els components només fan servir aquests noms, i cada paper té un valor de dia i un de nit. */
const light = {
  text: palette.ink,
  textSoft: palette.inkSoft,
  textOnBrand: palette.white,
  textOnBrandSoft: palette.onPineSoft,
  accent: palette.refuge,
  accentText: palette.refugeText,
  accentOnDark: palette.mint,
  /** Fons fosc de marca, sempre amb text blanc a sobre: portades, avisos i el botó Mapa/Llista. */
  brandDark: palette.pine,
  /** El verd de marca quan és ell el text o la icona. */
  brandText: palette.pine,
  background: palette.background,
  surface: palette.white as string,
  surfaceAccent: palette.mist,
  /** Peça que es mou per sobre d'una pista: opció triada i control lliscant. */
  thumb: palette.white as string,
  segmentActive: palette.white as string,
  /** Superfície translúcida sobre el mapa. */
  material: alpha(palette.white, 0.92),
  attribution: alpha(palette.white, 0.84),
  /** Vel sobre les imatges de mapa, que de nit enlluernarien. */
  mapShade: 'transparent',
  line: palette.line,
  border: palette.border,
  track: palette.track,
  segment: palette.segment,
  skeleton: palette.skeleton,
  iconFill: palette.iconFill,
  danger: palette.red,
  /** Fons vermell amb text blanc a sobre. */
  dangerFill: palette.red,
  dangerSoft: palette.redSoft,
  warning: palette.amber,
  /** Fons ambre amb text blanc a sobre. */
  warningFill: palette.amberFill,
  warningSoft: palette.amberSoft,
  strike: palette.strike,
  photoBackground: palette.photo,
  scrim: alpha(palette.ink, 0.78),
  /** Fons que deixa veure la pantalla de sota. */
  veil: alpha(palette.ink, 0.6),
  onDarkControl: alpha(palette.white, 0.14),
  /** Grups de refugis al mapa. */
  cluster: palette.pine,
  heatLow: palette.heatLow as string,
  heatHigh: palette.heatHigh as string,
  pending: palette.pending as Record<keyof typeof palette.pending, string>,
  /** Un to per tipus de refugi, amb força semblant perquè cap no cridi més que un altre. */
  kind: {
    open: tone([150, 12, 93], [155, 70, 30]),
    shepherd: tone([200, 12, 94], [200, 60, 38]),
    emergency: tone([46, 18, 96], [44, 80, 36]),
    closed: tone([4, 13, 96], [4, 72, 60]),
    orri: tone([265, 9, 95], [265, 40, 46]),
  } as Record<RefugeKind, { ground: string; text: string }>,
  /** Estat del refugi, de vermell a verd: 0 pobre, 1 correcte, 2 bé, 3 excel·lent. */
  condition: CONDITION_HUES.map(({ hue, day: [s, v] }) => ({ solid: hsv([hue, s, v]), ground: hsv([hue, 9, 95]), text: hsv([hue, Math.min(s + 8, 100), 38]) })),
  /** Perill d'allaus: els colors oficials de l'escala europea, iguals de dia i de nit perquè tothom els reconegui. */
  avalanche: {
    1: tone([80, 60, 100], [160, 35, 12]),
    2: tone([60, 100, 100], [160, 35, 12]),
    3: tone([36, 100, 100], [160, 35, 12]),
    4: tone([0, 100, 90], [0, 0, 100]),
    5: tone([0, 100, 42], [0, 0, 100]),
  } as Record<DangerLevel, { ground: string; text: string }>,
  /** La neu dels dibuixos: blanca també de nit. */
  snow: palette.white as string,
  avatar: AVATAR_HSV.map(hsv),
  transparent: 'transparent',
};

export type Colors = { readonly [Name in keyof typeof light]: (typeof light)[Name] };

const dark: Colors = {
  ...light,
  text: night.ink,
  textSoft: night.inkSoft,
  accent: night.refuge,
  accentText: night.refugeText,
  brandDark: night.pine,
  brandText: night.brandText,
  background: night.background,
  surface: night.surface,
  surfaceAccent: night.mist,
  thumb: palette.white,
  segmentActive: night.raised,
  material: alpha(night.surface, 0.94),
  attribution: alpha(night.surface, 0.84),
  mapShade: alpha(night.background, 0.45),
  line: night.line,
  border: night.border,
  track: night.track,
  segment: night.segment,
  skeleton: night.skeleton,
  iconFill: night.iconFill,
  danger: night.red,
  dangerFill: night.redFill,
  dangerSoft: night.redSoft,
  warning: night.amber,
  warningFill: night.amberFill,
  warningSoft: night.amberSoft,
  cluster: night.cluster,
  heatLow: night.heatLow,
  heatHigh: night.heatHigh,
  pending: night.pending,
  kind: {
    open: tone([150, 45, 23], [150, 26, 88]),
    shepherd: tone([200, 45, 26], [200, 28, 92]),
    emergency: tone([46, 50, 24], [46, 42, 92]),
    closed: tone([4, 45, 28], [4, 24, 96]),
    orri: tone([265, 35, 28], [265, 20, 95]),
  },
  condition: CONDITION_HUES.map(({ hue, night: [s, v] }) => ({ solid: hsv([hue, s, v]), ground: hsv([hue, 42, 22]), text: hsv([hue, 28, 92]) })),
  avatar: AVATAR_HSV.map(([h, s, v]) => hsv([h, s + 24, v - 52])),
};

export const themes: Record<Scheme, Colors> = { light, dark };
