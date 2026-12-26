import type { TextStyle } from 'react-native';

/** Una família per pes: a Android, `fontWeight` sobre una font pròpia engreixeix el traç dues vegades. */
export const fontFamily = {
  regular: 'HankenGrotesk_400Regular',
  medium: 'HankenGrotesk_500Medium',
  semibold: 'HankenGrotesk_600SemiBold',
  bold: 'HankenGrotesk_700Bold',
} as const;

export type FontWeight = keyof typeof fontFamily;

const heading = (fontSize: number, tracking: number, leading: number): TextStyle => ({
  fontFamily: fontFamily.bold,
  fontSize,
  letterSpacing: fontSize * tracking,
  lineHeight: Math.round(fontSize * leading),
});
const text = (fontSize: number): TextStyle => ({
  fontFamily: fontFamily.regular,
  fontSize,
  lineHeight: Math.round(fontSize * 1.42 * 10) / 10,
});

/** Escala tipogràfica. Els títols grans van més junts i el text petit respira. */
export const typography = {
  display: heading(34, -0.024, 1.12),
  title: heading(28, -0.024, 1.12),
  figure: heading(22, -0.018, 1.22),
  section: heading(20, -0.018, 1.22),
  card: heading(17, -0.012, 1.22),
  body: text(16),
  small: text(14),
  caption: text(13),
  /** Crèdit de les dades d'un mapa: ha de cabre en una línia. */
  credit: text(10),
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof typography;
export const HEADING_VARIANTS: readonly TextVariant[] = ['display', 'title', 'figure', 'section', 'card'];
