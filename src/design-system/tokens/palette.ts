/**
 * Paleta de l'app, definida en HSV (to, saturació, brillantor).
 *
 * És l'ÚNIC lloc on s'escriuen colors. La resta del codi fa servir els noms
 * semàntics de `colors.ts`, de manera que canviar un valor aquí el canvia a tot arreu.
 */
export type Hsv = readonly [hue: number, saturation: number, value: number];

/** Converteix un color HSV (0-360, 0-100, 0-100) a hexadecimal. */
export function hsv([h, s, v]: Hsv): string {
  const sat = s / 100;
  const val = v / 100;
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round((val - val * sat * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`.toUpperCase();
}

/** Afegeix opacitat (0-1) a un color hexadecimal. */
export function alpha(hex: string, opacity: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${opacity})`;
}

/** To del verd de marca: tots els verds i neutres en surten. */
export const BRAND_HUE = 160;
const green = (s: number, v: number) => hsv([BRAND_HUE, s, v]);

export const palette = {
  white: '#FFFFFF',
  ink: green(35, 12),
  inkSoft: green(18, 36),
  pine: green(55, 24),
  refuge: green(78, 44),
  refugeText: green(80, 38),
  mint: green(45, 86),
  mist: green(9, 92),
  line: green(5, 88),
  border: green(14, 56),
  background: green(1.5, 96),
  track: green(8, 84),
  segment: green(4, 89),
  skeleton: green(4, 90),
  iconFill: green(9, 95),
  onPineSoft: green(8, 89),
  photo: '#0D1311',
  red: hsv([4, 82, 68]),
  redSoft: hsv([4, 8, 98]),
  amber: hsv([40, 95, 42]),
  amberSoft: hsv([44, 18, 99]),
  strike: hsv([36, 88, 64]),
  heatLow: green(14, 90),
  heatHigh: green(34, 78),
  /** Botons que esperen el servidor: el mateix to, més clar. */
  pending: {
    primary: green(20, 90),
    secondary: green(4, 94),
    plain: green(2, 97),
    danger: hsv([4, 16, 97]),
    dangerSoft: hsv([4, 4, 99]),
    dangerBorder: hsv([4, 24, 92]),
  },
} as const;
