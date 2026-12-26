/**
 * Com es veu, mentre el dit va d'una pàgina a l'altra, la peça que marca l'opció: la vora de davant
 * s'avança i la del darrere l'atrapa. A mig camí és un 30 % més llarga.
 */
export function follow(position: number, last: number) {
  'worklet';
  const lead = 1.3;
  const inside = Math.min(last, Math.max(0, position));
  const page = Math.floor(inside);
  const progress = inside - page;
  const front = Math.min(1, progress * lead);
  const back = Math.max(0, 1 - (1 - progress) * lead);
  return { center: page + (front + back) / 2, stretch: 1 + front - back };
}

/** El valor de cada opció, a mig camí entre la pàgina d'on es ve i la d'on es va. */
export function between(values: readonly number[], position: number) {
  'worklet';
  const inside = Math.min(values.length - 1, Math.max(0, position));
  const page = Math.floor(inside);
  const next = Math.min(values.length - 1, page + 1);
  return values[page] + (values[next] - values[page]) * (inside - page);
}
