import { useEffect, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedReaction, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { duration } from '../tokens';

const SETTLE = { duration: 340, dampingRatio: 1 } as const;

export const usePagePosition = (index: number) => useSharedValue(index);

interface PageSwipe { index: number; last: number; width: number; position: SharedValue<number>; onChange: (index: number) => void }
const ARRIVED = 0.003;

export function usePageSwipe({ index, last, width, position, onChange }: PageSwipe) {
  const target = useSharedValue(index);
  const known = useSharedValue(index);
  const held = useSharedValue(false);
  const from = useSharedValue(0);
  useEffect(() => {
    known.value = index;
    if (target.value === index) return;
    target.value = index;
    position.value = withSpring(index, SETTLE);
  }, [index, known, target, position]);
  useAnimatedReaction(
    () => (!held.value && Math.abs(position.value - target.value) < ARRIVED ? target.value : null),
    (arrived) => {
      if (arrived === null || arrived === known.value) return;
      known.value = arrived;
      scheduleOnRN(onChange, arrived);
    },
  );
  return () => Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-14, 14])
    .onStart(() => {
      held.value = true;
      from.value = position.value;
    })
    .onUpdate((event) => {
      const next = from.value - event.translationX / width;
      position.value = next < 0 ? next / 4 : next > last ? last + (next - last) / 4 : next;
    })
    .onEnd((event) => {
      const thrown = event.translationX + event.velocityX * 0.2;
      const step = thrown < -width * 0.35 ? 1 : thrown > width * 0.35 ? -1 : 0;
      target.value = Math.min(last, Math.max(0, target.value + step));
      held.value = false;
      position.value = withSpring(target.value, { ...SETTLE, velocity: -event.velocityX / width });
    })
    .onFinalize(() => {
      if (!held.value) return;
      held.value = false;
      position.value = withSpring(target.value, SETTLE);
    });
}

export function usePaintedPages(index: number, last: number): ReadonlySet<number> {
  const [painted, setPainted] = useState<ReadonlySet<number>>(() => new Set([index]));
  if (!painted.has(index)) setPainted(new Set([...painted, index]));
  useEffect(() => {
    const timer = setTimeout(() => setPainted((current) => {
      const near = [index - 1, index + 1].filter((page) => page >= 0 && page <= last && !current.has(page));
      return near.length ? new Set([...current, ...near]) : current;
    }), duration.idle);
    return () => clearTimeout(timer);
  }, [index, last]);
  return painted;
}
