/** Espais, en múltiples de 2. El número diu els píxels. */
export const spacing = {
  s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s34: 34,
} as const;

/** Formes: camp 14, targeta 20, panell 28, botó rodó. */
export const radius = { thumb: 12, field: 14, note: 16, tile: 18, card: 20, sheet: 28, hero: 32, pill: 99 } as const;

/** Mides fixes de l'esquelet de pantalla. */
export const layout = {
  /** Mida tàctil mínima. */
  touch: 44,
  buttonHeight: 52,
  /** Espai a dalt quan el sistema no en reserva prou. */
  topInset: 48,
  topInsetBelowBanner: 16,
  bottomInset: 28,
  /** A partir d'aquí el marge de baix és la barra de tres botons d'Android (48) i no la ratlla dels gestos (fins a 34). */
  buttonBar: 40,
  gutter: 16,
  /** A les tauletes el contingut es queda en una columna llegible. */
  maxContentWidth: 600,
  tabBarHeight: 62,
  tabBarBottom: 18,
  /** Alçada que la barra de pestanyes tapa a sota del contingut. */
  tabBarSpace: 90,
} as const;

/** Per sota d'aquesta amplada les graelles perden una columna. */
export const breakpoints = { compact: 350, tablet: 700 } as const;
