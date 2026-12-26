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

export function between(values: readonly number[], position: number) {
  'worklet';
  const inside = Math.min(values.length - 1, Math.max(0, position));
  const page = Math.floor(inside);
  const next = Math.min(values.length - 1, page + 1);
  return values[page] + (values[next] - values[page]) * (inside - page);
}
