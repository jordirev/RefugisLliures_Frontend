import { cubicBezier } from 'react-native-reanimated';

export const EASE_OUT_POINTS = [0.23, 1, 0.32, 1] as const;
export const EASE_IN_OUT_POINTS = [0.77, 0, 0.175, 1] as const;
export const EASE_GLIDE_POINTS = [0.4, 0, 0.2, 1] as const;
export const easeFoldAway = cubicBezier(...EASE_GLIDE_POINTS);
export const easeOut = cubicBezier(...EASE_OUT_POINTS);
export const easeInOut = cubicBezier(...EASE_IN_OUT_POINTS);

export const duration = {
  press: 140,
  color: 180,
  menu: 180,
  pill: 240,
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
  spinnerDelay: 300,
  idle: 350,
  skeleton: 1100,
} as const;

export const SUBMIT_TIMEOUT_MS = 15_000;
