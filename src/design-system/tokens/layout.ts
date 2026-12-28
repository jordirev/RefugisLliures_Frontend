export const spacing = {
  s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s34: 34,
} as const;

export const radius = { thumb: 12, field: 14, note: 16, tile: 18, card: 20, sheet: 28, hero: 32, pill: 99 } as const;

export const layout = {
  touch: 44,
  buttonHeight: 52,
  topInset: 48,
  topInsetBelowBanner: 16,
  bottomInset: 28,
  /** A partir d'aquí el marge de baix és la barra de tres botons d'Android (48) i no la ratlla dels gestos (fins a 34). */
  buttonBar: 40,
  gutter: 16,
  maxContentWidth: 600,
  tabBarHeight: 62,
  tabBarBottom: 18,
  tabBarSpace: 90,
  uploadCardHeight: 60,
} as const;

export const breakpoints = { compact: 350, tablet: 700 } as const;
