import { cubicBezier } from 'react-native-reanimated';

/** Entrar i respondre: arrenca de pressa i frena. */
export const EASE_OUT_POINTS = [0.23, 1, 0.32, 1] as const;
/** Moure's d'un lloc a un altre: accelera i després frena. */
export const EASE_IN_OUT_POINTS = [0.77, 0, 0.175, 1] as const;
/** Plegar i lliscar: amb `easeOut` es faria mig camí en dos fotogrames i es veuria com un salt. */
export const EASE_GLIDE_POINTS = [0.4, 0, 0.2, 1] as const;
export const easeFoldAway = cubicBezier(...EASE_GLIDE_POINTS);
export const easeOut = cubicBezier(...EASE_OUT_POINTS);
export const easeInOut = cubicBezier(...EASE_IN_OUT_POINTS);

/** Durades en mil·lisegons. */
export const duration = {
  press: 140,
  color: 180,
  menu: 180,
  pill: 240,
  /** La peça que marca l'opció triada: la vora de davant i la que la segueix. */
  stretchLead: 240,
  stretchTail: 320,
  fold: 260,
  foldAway: 300,
  snack: 360,
  snackOut: 260,
  check: 320,
  marker: 320,
  card: 340,
  heart: 420,
  ring: 500,
  step: 520,
  spinner: 800,
  /** Espera mínima abans d'ensenyar un loader: si la resposta és ràpida, el botó no parpelleja. */
  spinnerDelay: 300,
  /** Quan una pantalla ja està quieta, es pinta el que encara no es veu. */
  idle: 350,
  skeleton: 1100,
} as const;

/** Temps màxim que una acció pot tenir la pantalla bloquejada. */
export const SUBMIT_TIMEOUT_MS = 15_000;
