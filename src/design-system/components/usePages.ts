import { useEffect, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { duration } from '../tokens';

const SETTLE = { duration: 340, dampingRatio: 1 } as const;

/** On és el dit entre les pàgines: 0 és la primera, 1 la segona i 0,5 a mig camí. Es dona a les pàgines i a les pastilles de dalt, i van juntes. */
export const usePagePosition = (index: number) => useSharedValue(index);

interface PageSwipe { index: number; last: number; width: number; position: SharedValue<number>; onChange: (index: number) => void }

/**
 * Passar pàgines lliscant: la posició segueix el dit i, en deixar-lo anar, compta l'embranzida.
 * Torna una funció perquè el mateix gest es pugui posar en més d'un lloc de la pantalla.
 */
export function usePageSwipe({ index, last, width, position, onChange }: PageSwipe) {
  const target = useSharedValue(index);
  const from = useSharedValue(0);
  useEffect(() => {
    // Quan ve del dit, la pàgina ja hi va: tornar a començar li trauria l'embranzida
    if (target.value === index) return;
    target.value = index;
    position.value = withSpring(index, SETTLE);
  }, [index, target, position]);
  return () => Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-14, 14])
    .onStart(() => {
      from.value = position.value;
    })
    .onUpdate((event) => {
      const next = from.value - event.translationX / width;
      // Passada l'última pàgina, cada cop costa més
      position.value = next < 0 ? next / 4 : next > last ? last + (next - last) / 4 : next;
    })
    .onEnd((event) => {
      const thrown = event.translationX + event.velocityX * 0.2;
      const step = thrown < -width * 0.35 ? 1 : thrown > width * 0.35 ? -1 : 0;
      const next = Math.min(last, Math.max(0, index + step));
      target.value = next;
      position.value = withSpring(next, { ...SETTLE, velocity: -event.velocityX / width });
      if (next !== index) scheduleOnRN(onChange, next);
    });
}

/** Quines pàgines es pinten: la que es veu i, quan la pantalla ja està quieta, les del costat. Les que ja s'han vist es queden. */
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
