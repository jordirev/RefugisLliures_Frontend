/** Separador de milers: a mà, perquè `Intl` no separa els números de quatre xifres en català ni en castellà. */
const SEPARATORS: Record<string, string> = { ca: '.', es: '.', en: ',', fr: '\u202F', eu: '.', gl: '.', oc: '.', pt: '.' };

export function formatNumber(value: number, locale: string): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, SEPARATORS[locale.slice(0, 2)] ?? '.');
}

export const formatAltitude = (metres: number, locale: string) => `${formatNumber(metres, locale)} m`;
/** Coordenada amb cinc decimals, prou per trobar una cabana (1 m). */
export const formatCoordinate = (value: number) => Number(value).toFixed(5);
