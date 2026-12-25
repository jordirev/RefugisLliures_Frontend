import { useEffect, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedReaction, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { duration } from '../tokens';

const SETTLE = { duration: 340, dampingRatio: 1 } as const;

/** On és el dit entre les pàgines: 0 és la primera, 1 la segona i 0,5 a mig camí. Es dona a les pàgines i a les pastilles de dalt, i van juntes. */
export const usePagePosition = (index: number) => useSharedValue(index);

interface PageSwipe { index: number; last: number; width: number; position: SharedValue<number>; onChange: (index: number) => void }
/** Amb tan poc que queda per arribar (uns 4 punts), la pàgina ja es dona per quieta. */
const ARRIVED = 0.01;

/**
 * Passar pàgines lliscant: la posició segueix el dit i, en deixar-lo anar, compta l'embranzida.
 * `onChange` arriba quan la pàgina ja és a lloc: Reanimated s'atura mentre React pinta, i si es
 * canviava en aixecar el dit el final del moviment anava a batzegades.
 * Torna una funció perquè el mateix gest es pugui posar en més d'un lloc de la pantalla.
 */
export function usePageSwipe({ index, last, width, position, onChange }: PageSwipe) {
  /** On va la pàgina, i l'última que React ja sap. */
  const target = useSharedValue(index);
  const known = useSharedValue(index);
  const held = useSharedValue(false);
  const from = useSharedValue(0);
  useEffect(() => {
    known.value = index;
    // Quan ve del dit, la pàgina ja hi és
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
      // Passada l'última pàgina, cada cop costa més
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
      // El sistema ha tallat el gest a mig camí: torna a la pàgina on era
      if (!held.value) return;
      held.value = false;
      position.value = withSpring(target.value, SETTLE);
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
